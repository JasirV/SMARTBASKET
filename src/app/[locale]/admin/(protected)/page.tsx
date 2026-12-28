import {
  BarChart3,
  BadgePercent,
  Package,
  ScrollText,
  Store,
  Tag,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import {
  canAccessAdminNav,
  hasPermission,
  type AdminNavKey,
} from "@/lib/auth/permissions";
import { getAuthContext, type AuthUser } from "@/lib/auth/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const statKeys = [
  "supermarkets",
  "branches",
  "products",
  "activeOffers",
  "publishedFlyers",
  "expiredOffers",
  "pendingImports",
] as const;

const moduleCards: {
  key:
    | "users"
    | "reports"
    | "imports"
    | "audit"
    | "supermarkets"
    | "branches"
    | "categories"
    | "products"
    | "offers"
    | "flyers"
    | "price_history"
    | "indoor_maps"
    | "roles"
    | "permissions"
    | "seo"
    | "settings";
  icon: LucideIcon;
  href?: string;
}[] = [
  { key: "supermarkets", icon: Store, href: "/admin/supermarkets" },
  { key: "branches", icon: Store, href: "/admin/branches" },
  { key: "categories", icon: Package, href: "/admin/categories" },
  { key: "products", icon: Package, href: "/admin/products" },
  { key: "offers", icon: BadgePercent, href: "/admin/offers" },
  { key: "flyers", icon: Tag, href: "/admin/flyers" },
  { key: "price_history", icon: BarChart3, href: "/admin/price-history" },
  { key: "indoor_maps", icon: Store, href: "/admin/indoor-maps" },
  { key: "imports", icon: Upload, href: "/admin/imports" },
  { key: "users", icon: Users, href: "/admin/users" },
  { key: "roles", icon: Users, href: "/admin/roles" },
  { key: "permissions", icon: Users, href: "/admin/permissions" },
  { key: "reports", icon: BarChart3, href: "/admin/reports" },
  { key: "audit", icon: ScrollText, href: "/admin/audit" },
  { key: "seo", icon: Tag, href: "/admin/seo" },
  { key: "settings", icon: Package, href: "/admin/settings" },
];

type DashboardCounts = {
  supermarkets: number;
  branches: number;
  products: number;
  activeOffers: number;
  publishedFlyers: number;
  expiredOffers: number;
  pendingImports: number;
  dataFreshness: string | null;
  recentActivity: { id: number; occurred_at: string; actor_user_id: string | null; action: string; table_name: string | null }[];
};

async function loadCounts(user: AuthUser): Promise<DashboardCounts | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const now = new Date().toISOString();
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  try {
    const supermarketFilter = isManager ? user.supermarketIds : null;

    let supermarketsQ = supabase.from("supermarkets").select("id", { count: "exact", head: true });
    let branchesQ = supabase.from("branches").select("id", { count: "exact", head: true });
    let activeOffersQ = supabase
      .from("offers")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .lte("valid_from", now)
      .gte("valid_to", now);
    let publishedFlyersQ = supabase
      .from("flyers")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .gte("valid_to", now);
    let expiredOffersQ = supabase
      .from("offers")
      .select("id", { count: "exact", head: true })
      .lt("valid_to", now);

    if (isManager && supermarketFilter) {
      supermarketsQ = supermarketsQ.in("id", supermarketFilter);
      branchesQ = branchesQ.in("supermarket_id", supermarketFilter);
      activeOffersQ = activeOffersQ.in("supermarket_id", supermarketFilter);
      publishedFlyersQ = publishedFlyersQ.in("supermarket_id", supermarketFilter);
      expiredOffersQ = expiredOffersQ.in("supermarket_id", supermarketFilter);
    }

    const [
      supermarkets,
      branches,
      products,
      activeOffers,
      publishedFlyers,
      expiredOffers,
      pendingImports,
      latestProduct,
      latestPrice,
    ] = await Promise.all([
      supermarketsQ,
      branchesQ,
      supabase.from("products").select("id", { count: "exact", head: true }),
      activeOffersQ,
      publishedFlyersQ,
      expiredOffersQ,
      supabase
        .from("data_import_jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      supabase.from("products").select("updated_at").order("updated_at", { ascending: false }).limit(1),
      supabase
        .from("price_history")
        .select("recorded_at")
        .order("recorded_at", { ascending: false })
        .limit(1),
    ]);

    if (
      supermarkets.error ||
      branches.error ||
      products.error ||
      activeOffers.error ||
      publishedFlyers.error ||
      expiredOffers.error ||
      pendingImports.error
    ) {
      return null;
    }

    const dates = [
      latestProduct.data?.[0]?.updated_at,
      latestPrice.data?.[0]?.recorded_at,
    ].filter(Boolean) as string[];
    const dataFreshness = dates.length ? dates.sort().reverse()[0] : null;

    let recentActivity: DashboardCounts["recentActivity"] = [];
    if (user.permissions.includes("audit.read")) {
      const { data } = await supabase
        .from("audit_logs")
        .select("id, occurred_at, actor_user_id, action, table_name")
        .order("occurred_at", { ascending: false })
        .limit(5);
      recentActivity = data ?? [];
    }

    return {
      supermarkets: supermarkets.count ?? 0,
      branches: branches.count ?? 0,
      products: products.count ?? 0,
      activeOffers: activeOffers.count ?? 0,
      publishedFlyers: publishedFlyers.count ?? 0,
      expiredOffers: expiredOffers.count ?? 0,
      pendingImports: pendingImports.count ?? 0,
      dataFreshness,
      recentActivity,
    };
  } catch {
    return null;
  }
}

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const auth = await getAuthContext();

  if (!auth.configured || !auth.user) {
    redirect(`/${locale}/admin/login`);
  }

  const user = auth.user;
  const t = await getTranslations({ locale, namespace: "Admin" });
  const counts = await loadCounts(user);
  const displayName = user.fullName ?? user.email ?? t("accountLabel");

  const allowedModuleKeys: Record<string, boolean> = {
    users: canAccessAdminNav(user.permissions, "users"),
    reports: canAccessAdminNav(user.permissions, "reports"),
    imports: canAccessAdminNav(user.permissions, "imports"),
    audit: canAccessAdminNav(user.permissions, "audit"),
    supermarkets: hasPermission(user.permissions, "supermarkets.manage"),
    branches: hasPermission(user.permissions, "supermarkets.manage"),
    categories: hasPermission(user.permissions, "products.manage"),
    products: hasPermission(user.permissions, "products.manage"),
    offers: hasPermission(user.permissions, "offers.manage"),
    flyers: hasPermission(user.permissions, "flyers.manage"),
    price_history: hasPermission(user.permissions, "reports.read"),
    indoor_maps: hasPermission(user.permissions, "stores.manage"),
    roles: hasPermission(user.permissions, "roles.manage"),
    permissions: hasPermission(user.permissions, "roles.manage"),
    seo: hasPermission(user.permissions, "users.manage"),
    settings: true,
  } satisfies Partial<Record<AdminNavKey, boolean>>;

  const visibleCards = moduleCards.filter((card) => allowedModuleKeys[card.key]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold text-foreground">{t("title")}</h1>
        <p className="max-w-2xl text-muted-foreground">
          {t("signedInAs", { name: displayName })}
        </p>
        <div className="flex flex-wrap gap-2">
          {user.roles.map((role) => (
            <Badge key={role} variant="secondary">
              {t(`roles.${role}`)}
            </Badge>
          ))}
        </div>
      </div>

      <section aria-labelledby="admin-overview-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="admin-overview-heading" className="text-xl font-semibold">
            {t("overview.statsTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("overview.description")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statKeys.map((key) => (
            <Card key={key} className="gap-3 py-5">
              <CardHeader>
                <CardDescription>{t(`overview.stats.${key}`)}</CardDescription>
                <CardTitle className="text-3xl font-bold">
                  {counts ? counts[key] : t("overview.emptyValue")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs font-medium text-muted-foreground">
                  {counts ? t("overview.statsTitle") : t("overview.notAvailable")}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="gap-3 py-5">
          <CardHeader>
            <CardDescription>{t("overview.dataFreshness")}</CardDescription>
            <CardTitle className="text-2xl font-bold">
              {counts?.dataFreshness
                ? new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Dubai",
                  }).format(new Date(counts.dataFreshness))
                : t("overview.emptyValue")}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="gap-3 py-5">
          <CardHeader>
            <CardTitle className="text-base">{t("overview.recentActivity")}</CardTitle>
          </CardHeader>
          <CardContent>
            {counts && counts.recentActivity.length > 0 ? (
              <ul className="flex flex-col gap-2 text-sm">
                {counts.recentActivity.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-3 border-b border-border pb-2 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{row.action}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.table_name ?? "—"} · {row.actor_user_id ?? t("overview.systemActor")}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "Asia/Dubai",
                      }).format(new Date(row.occurred_at))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t("overview.noActivity")}</p>
            )}
          </CardContent>
        </Card>
      </section>

      {visibleCards.length > 0 ? (
        <section aria-labelledby="admin-modules-heading" className="flex flex-col gap-4">
          <h2 id="admin-modules-heading" className="text-xl font-semibold">
            {t("overview.modulesTitle")}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {visibleCards.map(({ key, icon: Icon, href }) => {
              const body = (
                <Card className="h-full gap-4 py-5 transition-colors hover:border-primary/40">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex size-10 items-center justify-center rounded-lg bg-accent text-primary">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      {!href ? <Badge variant="outline">{t("nav.soon")}</Badge> : null}
                    </div>
                    <CardTitle className="mt-2">{t(`nav.${key}`)}</CardTitle>
                    <CardDescription>{t(`overview.modules.${key}`)}</CardDescription>
                  </CardHeader>
                </Card>
              );

              return href ? (
                <Link
                  key={key}
                  href={href}
                  className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                >
                  {body}
                </Link>
              ) : (
                <div key={key}>{body}</div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
