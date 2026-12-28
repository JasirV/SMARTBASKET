import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminNav, type AdminNavItem } from "@/features/admin/components/admin-nav";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { Link } from "@/i18n/navigation";
import {
  canAccessAdminNav,
  isStaffUser,
  type AdminNavKey,
} from "@/lib/auth/permissions";
import { getAuthContext, type AuthUser } from "@/lib/auth/server";

const NAV_ORDER: AdminNavKey[] = [
  "overview",
  "supermarkets",
  "branches",
  "categories",
  "products",
  "offers",
  "flyers",
  "price_history",
  "indoor_maps",
  "imports",
  "users",
  "roles",
  "permissions",
  "reports",
  "audit",
  "seo",
  "settings",
];

const IMPLEMENTED_HREFS: Partial<Record<AdminNavKey, string>> = {
  overview: "/admin",
  supermarkets: "/admin/supermarkets",
  branches: "/admin/branches",
  categories: "/admin/categories",
  products: "/admin/products",
  offers: "/admin/offers",
  flyers: "/admin/flyers",
  price_history: "/admin/price-history",
  indoor_maps: "/admin/indoor-maps",
  imports: "/admin/imports",
  users: "/admin/users",
  roles: "/admin/roles",
  permissions: "/admin/permissions",
  reports: "/admin/reports",
  audit: "/admin/audit",
  seo: "/admin/seo",
  settings: "/admin/settings",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Admin" });

  return {
    title: t("title"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminProtectedLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <Suspense fallback={<AdminShellFallback />}>
      <AdminProtectedShell locale={locale}>{children}</AdminProtectedShell>
    </Suspense>
  );
}

function AdminShellFallback() {
  return (
    <div className="flex min-h-screen flex-col bg-background" aria-busy="true">
      <div className="h-16 border-b border-border bg-surface" />
      <div className="flex flex-1 flex-col gap-6 p-6 lg:flex-row">
        <div className="h-48 w-full rounded-xl bg-muted lg:w-64" />
        <div className="h-64 flex-1 rounded-xl bg-muted" />
      </div>
    </div>
  );
}

function buildNavItems(user: AuthUser): AdminNavItem[] {
  return NAV_ORDER.filter((key) =>
    canAccessAdminNav(user.permissions, key),
  ).map((key) => ({
    key,
    href: IMPLEMENTED_HREFS[key],
  }));
}

async function AdminProtectedShell({
  locale,
  children,
}: {
  locale: string;
  children: ReactNode;
}) {
  const auth = await getAuthContext();

  if (!auth.configured || !auth.user) {
    redirect(`/${locale}/admin/login`);
  }

  const user = auth.user;

  if (!user.isActive || !isStaffUser(user.roles, user.permissions)) {
    return <AdminAccessDenied locale={locale} />;
  }

  const t = await getTranslations({ locale, namespace: "Admin" });
  const nav = await getTranslations({ locale, namespace: "Nav" });
  const navItems = buildNavItems(user);
  const displayName = user.fullName ?? user.email ?? t("accountLabel");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-surface">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo ariaLabel={`SmartBasket UAE - ${nav("home")}`} />
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {nav("admin")}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            <div className="hidden flex-col items-end text-xs sm:flex">
              <span className="max-w-48 truncate font-medium text-foreground">
                {displayName}
              </span>
              <span className="max-w-56 truncate text-muted-foreground">
                {user.roles.map((role) => t(`roles.${role}`)).join(", ") ||
                  t("accountLabel")}
              </span>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
            >
              <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
              <span className="hidden sm:inline">{t("backToSite")}</span>
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="border-b border-border bg-surface px-4 py-4 lg:w-64 lg:shrink-0 lg:border-e lg:border-b-0 lg:py-6">
          <AdminNav
            items={navItems}
            className="flex-row flex-wrap gap-1 lg:flex-col"
          />
        </aside>
        <main id="main" className="flex-1 px-4 py-8 sm:px-6 lg:px-10">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

async function AdminAccessDenied({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "Admin" });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="flex h-16 items-center px-4 sm:px-6">
          <Logo ariaLabel="SmartBasket UAE" />
        </div>
      </header>
      <main
        id="main"
        className="flex flex-1 items-center justify-center px-4 py-12"
      >
        <Card className="w-full max-w-md">
          <CardHeader>
            <span className="mb-2 inline-flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <ShieldAlert className="size-5" aria-hidden="true" />
            </span>
            <CardTitle className="text-2xl">{t("accessDeniedTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {t("accessDeniedBody")}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <SignOutButton />
              <Button asChild variant="ghost">
                <Link href="/">{t("backToSite")}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
