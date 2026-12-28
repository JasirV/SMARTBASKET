import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requirePermissionPage } from "@/lib/auth/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { IndoorMapsManager } from "@/features/admin/components/indoor-maps-manager";

export default async function AdminIndoorMapsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await requirePermissionPage(locale, "stores.manage");
  const t = await getTranslations({ locale, namespace: "Admin" });
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(`/${locale}/admin/login`);
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let mapsQuery = supabase.from("store_maps").select("*").order("name_en");
  let branchesQuery = supabase.from("branches").select("id, name_en, name_ar").order("name_en");
  if (isManager) {
    branchesQuery = branchesQuery.in("supermarket_id", user.supermarketIds);
  }
  const branchesRes = await branchesQuery;
  const branchIds = (branchesRes.data ?? []).map((b) => b.id);
  if (isManager && branchIds.length > 0) {
    mapsQuery = mapsQuery.in("branch_id", branchIds);
  }
  const mapsRes = isManager && branchIds.length === 0 ? { data: [], error: null } : await mapsQuery;
  const mapIds = (mapsRes.data ?? []).map((m) => m.id);

  let sectionsQuery = supabase.from("store_sections").select("*").order("display_order");
  let nodesQuery = supabase.from("navigation_nodes").select("*").order("created_at");
  let edgesQuery = supabase.from("navigation_edges").select("*").order("created_at");
  if (isManager) {
    if (mapIds.length > 0) {
      sectionsQuery = sectionsQuery.in("store_map_id", mapIds);
      nodesQuery = nodesQuery.in("store_map_id", mapIds);
      edgesQuery = edgesQuery.in("store_map_id", mapIds);
    }
  }
  const [sectionsRes, nodesRes, edgesRes, catsRes] = await Promise.all([
    isManager && mapIds.length === 0 ? Promise.resolve({ data: [], error: null }) : sectionsQuery,
    isManager && mapIds.length === 0 ? Promise.resolve({ data: [], error: null }) : nodesQuery,
    isManager && mapIds.length === 0 ? Promise.resolve({ data: [], error: null }) : edgesQuery,
    supabase.from("categories").select("id, name_en, name_ar").order("display_order"),
  ]);

  const sectionIds = (sectionsRes.data ?? []).map((s) => s.id);
  const locationsRes =
    isManager && sectionIds.length === 0
      ? { data: [], error: null }
      : sectionIds.length === 0
        ? await supabase.from("product_locations").select("*")
        : await supabase.from("product_locations").select("*").in("store_section_id", sectionIds);
  const productsRes = await supabase.from("products").select("id, name_en, name_ar").order("name_en");

  if (mapsRes.error) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">{t("nav.indoor_maps")}</h1>
        <p role="alert" className="text-sm text-destructive">{t("errors.generic")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("nav.indoor_maps")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Store maps, floor plans, store sections, navigation graph, and product locations.
        </p>
      </div>
      <IndoorMapsManager
        maps={mapsRes.data ?? []}
        branches={branchesRes.data ?? []}
        sections={sectionsRes.data ?? []}
        categories={catsRes.data ?? []}
        nodes={nodesRes.data ?? []}
        edges={edgesRes.data ?? []}
        productLocations={locationsRes.data ?? []}
        products={productsRes.data ?? []}
      />
    </div>
  );
}
