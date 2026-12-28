import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { FlyersManager } from "@/features/admin/components/flyers-manager";

export default async function AdminFlyersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await requirePermissionPage(locale, "flyers.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let flyersQuery = supabase.from("flyers").select("*").order("valid_to", { ascending: false });
  let marketsQuery = supabase.from("supermarkets").select("id, name_en, name_ar").order("display_order");
  if (isManager) {
    flyersQuery = flyersQuery.in("supermarket_id", user.supermarketIds);
    marketsQuery = marketsQuery.in("id", user.supermarketIds);
  }
  const flyersRes = await flyersQuery;
  const marketsRes = await marketsQuery;
  const flyerIds = (flyersRes.data ?? []).map((f) => f.id);
  let pagesQuery = supabase.from("flyer_pages").select("*").order("page_number");
  if (isManager && flyerIds.length > 0) pagesQuery = pagesQuery.in("flyer_id", flyerIds);
  if (isManager && flyerIds.length === 0) {
    // no pages
  }
  const pagesRes = isManager && flyerIds.length === 0 ? { data: [], error: null } : await pagesQuery;
  if (flyersRes.error) {
    return <div className="flex flex-col gap-4"><h1 className="text-2xl font-bold">{t("nav.flyers")}</h1><p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p></div>;
  }
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-2xl font-bold">{t("nav.flyers")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("overview.modules.flyers")}</p></div>
      <FlyersManager items={flyersRes.data ?? []} supermarkets={marketsRes.data ?? []} pages={pagesRes.data ?? []} />
    </div>
  );
}