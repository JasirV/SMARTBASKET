import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  storeMapId: z.uuid(),
  categoryId: z.uuid().optional().nullable(),
  nameEn: z.string().min(1).max(80),
  nameAr: z.string().min(1).max(80),
  code: z.string().max(16).optional().nullable(),
  sectionType: z.enum(["aisle","shelf","department","checkout","entrance","service"]).optional(),
  x: z.number().min(0).optional().nullable(),
  y: z.number().min(0).optional().nullable(),
  width: z.number().positive().optional().nullable(),
  height: z.number().positive().optional().nullable(),
  displayOrder: z.number().int().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let allowedMapIds: string[] | null = null;
  if (isManager) {
    const { data: branches } = await auth.session.supabase
      .from("branches")
      .select("id")
      .in("supermarket_id", user.supermarketIds);
    const branchIds = (branches ?? []).map((b) => b.id);
    if (branchIds.length === 0) return apiOk({ items: [] });
    const { data: maps } = await auth.session.supabase
      .from("store_maps")
      .select("id")
      .in("branch_id", branchIds);
    allowedMapIds = (maps ?? []).map((m) => m.id);
    if (allowedMapIds.length === 0) return apiOk({ items: [] });
  }

  const url = new URL(request.url);
  const mapId = url.searchParams.get("storeMapId");
  let q = auth.session.supabase.from("store_sections").select("*").order("display_order");
  if (mapId) q = q.eq("store_map_id", mapId);
  if (allowedMapIds) q = q.in("store_map_id", allowedMapIds);
  const { data, error } = await q;
  if (error) return apiError(500, "server_error", "Store sections could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid store section data.");
  const v = parsed.data;

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager) {
    const { data: storeMap } = await auth.session.supabase
      .from("store_maps")
      .select("branch_id")
      .eq("id", v.storeMapId)
      .maybeSingle();
    if (!storeMap) {
      return apiError(404, "not_found", "Store map not found.");
    }
    const { data: branch } = await auth.session.supabase
      .from("branches")
      .select("supermarket_id")
      .eq("id", storeMap.branch_id)
      .maybeSingle();
    if (!branch || !user.supermarketIds.includes(branch.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this store map.");
    }
  }
  const { data, error } = await auth.session.supabase.from("store_sections").insert({
    store_map_id: v.storeMapId,
    category_id: v.categoryId ?? null,
    name_en: v.nameEn,
    name_ar: v.nameAr,
    code: v.code ?? null,
    section_type: v.sectionType ?? "aisle",
    x: v.x ?? null,
    y: v.y ?? null,
    width: v.width ?? null,
    height: v.height ?? null,
    display_order: v.displayOrder ?? 0,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.store_section_created", tableName: "store_sections", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}