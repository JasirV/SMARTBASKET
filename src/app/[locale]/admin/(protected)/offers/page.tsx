import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OffersManager } from "@/features/admin/components/offers-manager";

export default async function AdminOffersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await requirePermissionPage(locale, "offers.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let offersQuery = supabase.from("offers").select("*").order("valid_to", { ascending: false });
  let marketsQuery = supabase.from("supermarkets").select("id, name_en, name_ar").order("display_order");
  let branchesQuery = supabase.from("branches").select("id, name_en, name_ar, supermarket_id").order("name_en");
  let flyersQuery = supabase.from("flyers").select("id, title_en, title_ar").order("valid_to", { ascending: false });
  if (isManager) {
    offersQuery = offersQuery.in("supermarket_id", user.supermarketIds);
    marketsQuery = marketsQuery.in("id", user.supermarketIds);
    branchesQuery = branchesQuery.in("supermarket_id", user.supermarketIds);
    flyersQuery = flyersQuery.in("supermarket_id", user.supermarketIds);
  }
  const [offersRes, productsRes, marketsRes, branchesRes, flyersRes] = await Promise.all([
    offersQuery,
    supabase.from("products").select("id, name_en, name_ar").order("name_en"),
    marketsQuery,
    branchesQuery,
    flyersQuery,
  ]);
  if (offersRes.error) {
    return <div className="flex flex-col gap-4"><h1 className="text-2xl font-bold">{t("nav.offers")}</h1><p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p></div>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.offers")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("overview.modules.offers")}</p></div>
      <OffersManager
        items={offersRes.data ?? []}
        products={productsRes.data ?? []}
        supermarkets={marketsRes.data ?? []}
        branches={branchesRes.data ?? []}
        flyers={flyersRes.data ?? []}
      />
    </div>
  );
}