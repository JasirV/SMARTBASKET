import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { DEMO_BRANCHES, getDemoBranchMap } from "./demo-indoor";
import type { IndoorMapData, IndoorSection, StoreBranch } from "../types";

type Db = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

function openingHoursText(value: unknown): string | null {
  if (typeof value === "string") return value;
  return null;
}

function mapSectionRow(row: Database["public"]["Tables"]["store_sections"]["Row"]): IndoorSection {
  return {
    id: row.id,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    code: row.code,
    sectionType: row.section_type,
    x: row.x,
    y: row.y,
    width: row.width,
    height: row.height,
    categoryId: row.category_id,
  };
}

/**
 * Loads active supermarket branches with coordinates.
 * Falls back to demo branches when Supabase is not configured.
 */
export async function loadPublicBranches(): Promise<{
  items: StoreBranch[];
  demo: boolean;
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { items: DEMO_BRANCHES, demo: true };

  const [storesRes, branchesRes, mapsRes] = await Promise.all([
    supabase.from("supermarkets").select("id, slug, name_en, name_ar, is_active"),
    supabase
      .from("branches")
      .select(
        "id, slug, name_en, name_ar, emirate, area, address_line, latitude, longitude, phone, opening_hours, supermarket_id, is_active",
      )
      .eq("is_active", true)
      .order("name_en"),
    supabase.from("store_maps").select("branch_id").eq("is_active", true),
  ]);

  if (storesRes.error || branchesRes.error) {
    return { items: [], demo: false };
  }

  const stores = new Map(
    (storesRes.data ?? [])
      .filter((store) => store.is_active)
      .map((store) => [store.id, store]),
  );
  const mappedBranches = new Set(
    (mapsRes.data ?? []).map((map) => map.branch_id),
  );

  const items: StoreBranch[] = [];
  for (const branch of branchesRes.data ?? []) {
    const store = stores.get(branch.supermarket_id);
    if (!store) continue;
    items.push({
      id: branch.id,
      slug: branch.slug,
      nameEn: branch.name_en,
      nameAr: branch.name_ar,
      storeSlug: store.slug,
      storeNameEn: store.name_en,
      storeNameAr: store.name_ar,
      emirate: branch.emirate,
      area: branch.area,
      addressLine: branch.address_line,
      latitude: branch.latitude,
      longitude: branch.longitude,
      phone: branch.phone,
      openingHours: openingHoursText(branch.opening_hours),
      hasIndoorMap: mappedBranches.has(branch.id),
    });
  }
  return { items, demo: false };
}

async function loadBranchRow(
  supabase: Db,
  branchId: string,
): Promise<{ branch: StoreBranch; mapRowId: string | null } | null> {
  const { data: branch } = await supabase
    .from("branches")
    .select(
      "id, slug, name_en, name_ar, emirate, area, address_line, latitude, longitude, phone, opening_hours, supermarket_id, is_active",
    )
    .eq("id", branchId)
    .eq("is_active", true)
    .maybeSingle();
  if (!branch) return null;

  const { data: store } = await supabase
    .from("supermarkets")
    .select("id, slug, name_en, name_ar, is_active")
    .eq("id", branch.supermarket_id)
    .eq("is_active", true)
    .maybeSingle();
  if (!store) return null;

  const { data: mapRow } = await supabase
    .from("store_maps")
    .select("id")
    .eq("branch_id", branchId)
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle();

  return {
    branch: {
      id: branch.id,
      slug: branch.slug,
      nameEn: branch.name_en,
      nameAr: branch.name_ar,
      storeSlug: store.slug,
      storeNameEn: store.name_en,
      storeNameAr: store.name_ar,
      emirate: branch.emirate,
      area: branch.area,
      addressLine: branch.address_line,
      latitude: branch.latitude,
      longitude: branch.longitude,
      phone: branch.phone,
      openingHours: openingHoursText(branch.opening_hours),
      hasIndoorMap: Boolean(mapRow),
    },
    mapRowId: mapRow?.id ?? null,
  };
}

async function loadIndoorMap(
  supabase: Db,
  mapId: string,
): Promise<IndoorMapData | null> {
  const { data: mapRow } = await supabase
    .from("store_maps")
    .select("*")
    .eq("id", mapId)
    .maybeSingle();
  if (!mapRow) return null;

  const [sectionsRes, nodesRes, edgesRes] = await Promise.all([
    supabase
      .from("store_sections")
      .select("*")
      .eq("store_map_id", mapId)
      .order("display_order"),
    supabase.from("navigation_nodes").select("*").eq("store_map_id", mapId),
    supabase.from("navigation_edges").select("*").eq("store_map_id", mapId),
  ]);

  const sections = (sectionsRes.data ?? []).map(mapSectionRow);
  const sectionIds = sections.map((section) => section.id);

  const locationsRes =
    sectionIds.length === 0
      ? { data: [], error: null }
      : await supabase
          .from("product_locations")
          .select("*")
          .in("store_section_id", sectionIds);

  const rawLocations = locationsRes.data ?? [];
  const productIds = Array.from(
    new Set(rawLocations.map((location) => location.product_id)),
  );
  const productsRes =
    productIds.length === 0
      ? { data: [], error: null }
      : await supabase
          .from("products")
          .select("id, name_en, name_ar")
          .in("id", productIds);
  const products = new Map(
    (productsRes.data ?? []).map((product) => [product.id, product]),
  );

  return {
    map: {
      id: mapRow.id,
      branchId: mapRow.branch_id,
      nameEn: mapRow.name_en,
      nameAr: mapRow.name_ar,
      widthM: mapRow.width_m && mapRow.width_m > 0 ? mapRow.width_m : 40,
      heightM: mapRow.height_m && mapRow.height_m > 0 ? mapRow.height_m : 30,
      floorPlanUrl: mapRow.floor_plan_url,
    },
    sections,
    nodes: (nodesRes.data ?? []).map((node) => ({
      id: node.id,
      sectionId: node.store_section_id,
      nodeType: node.node_type,
      label: node.label,
      x: node.x,
      y: node.y,
      isWalkable: node.is_walkable,
    })),
    edges: (edgesRes.data ?? []).map((edge) => ({
      id: edge.id,
      fromNodeId: edge.from_node_id,
      toNodeId: edge.to_node_id,
      distanceM: edge.distance_m,
      isBidirectional: edge.is_bidirectional,
      isAccessible: edge.is_accessible,
    })),
    productLocations: rawLocations.map((location) => {
      const product = products.get(location.product_id);
      return {
        id: location.id,
        productId: location.product_id,
        sectionId: location.store_section_id,
        shelfLabel: location.shelf_label,
        notes: location.notes,
        isPrimary: location.is_primary,
        productNameEn: product?.name_en ?? "Unknown product",
        productNameAr: product?.name_ar ?? "منتج غير معروف",
      };
    }),
  };
}

/**
 * Loads one branch and its active indoor map.
 * Falls back to demo data when Supabase is not configured.
 */
export async function loadPublicBranchMap(branchId: string): Promise<{
  branch: StoreBranch | null;
  map: IndoorMapData | null;
  demo: boolean;
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    const branch = DEMO_BRANCHES.find((item) => item.id === branchId) ?? null;
    if (!branch) return { branch: null, map: null, demo: true };
    return { branch, map: getDemoBranchMap(branchId), demo: true };
  }

  const row = await loadBranchRow(supabase, branchId);
  if (!row) return { branch: null, map: null, demo: false };
  if (!row.mapRowId) return { branch: row.branch, map: null, demo: false };

  const map = await loadIndoorMap(supabase, row.mapRowId);
  return { branch: row.branch, map, demo: false };
}
