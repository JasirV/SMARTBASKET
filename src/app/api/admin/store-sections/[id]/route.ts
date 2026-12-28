import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  storeMapId: z.uuid().optional(),
  categoryId: z.uuid().optional().nullable(),
  nameEn: z.string().min(1).max(80).optional(),
  nameAr: z.string().min(1).max(80).optional(),
  code: z.string().max(16).optional().nullable(),
  sectionType: z.enum(["aisle","shelf","department","checkout","entrance","service"]).optional(),
  x: z.number().min(0).optional().nullable(),
  y: z.number().min(0).optional().nullable(),
  width: z.number().positive().optional().nullable(),
  height: z.number().positive().optional().nullable(),
  displayOrder: z.number().int().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");
  const v = parsed.data;

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager) {
    const { data: existing } = await auth.session.supabase
      .from("store_sections")
      .select("store_map_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing) {
      return apiError(404, "not_found", "Not found.");
    }
    const { data: storeMap } = await auth.session.supabase
      .from("store_maps")
      .select("branch_id")
      .eq("id", existing.store_map_id)
      .maybeSingle();
    if (storeMap) {
      const { data: branch } = await auth.session.supabase
        .from("branches")
        .select("supermarket_id")
        .eq("id", storeMap.branch_id)
        .maybeSingle();
      if (!branch || !user.supermarketIds.includes(branch.supermarket_id)) {
        return apiError(403, "forbidden", "You do not have access to this store section.");
      }
    }
    if (v.storeMapId) {
      const { data: newMap } = await auth.session.supabase
        .from("store_maps")
        .select("branch_id")
        .eq("id", v.storeMapId)
        .maybeSingle();
      if (newMap) {
        const { data: newBranch } = await auth.session.supabase
          .from("branches")
          .select("supermarket_id")
          .eq("id", newMap.branch_id)
          .maybeSingle();
        if (!newBranch || !user.supermarketIds.includes(newBranch.supermarket_id)) {
          return apiError(403, "forbidden", "You do not have access to this store map.");
        }
      }
    }
  }
  const update: Record<string, unknown> = {};
  if (v.storeMapId !== undefined) update.store_map_id = v.storeMapId;
  if (v.categoryId !== undefined) update.category_id = v.categoryId;
  if (v.nameEn !== undefined) update.name_en = v.nameEn;
  if (v.nameAr !== undefined) update.name_ar = v.nameAr;
  if (v.code !== undefined) update.code = v.code;
  if (v.sectionType !== undefined) update.section_type = v.sectionType;
  if (v.x !== undefined) update.x = v.x;
  if (v.y !== undefined) update.y = v.y;
  if (v.width !== undefined) update.width = v.width;
  if (v.height !== undefined) update.height = v.height;
  if (v.displayOrder !== undefined) update.display_order = v.displayOrder;
  const { data, error } = await auth.session.supabase.from("store_sections").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.store_section_updated", tableName: "store_sections", recordPk: id, newData: data });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager) {
    const { data: existing } = await auth.session.supabase
      .from("store_sections")
      .select("store_map_id")
      .eq("id", id)
      .maybeSingle();
    if (existing) {
      const { data: storeMap } = await auth.session.supabase
        .from("store_maps")
        .select("branch_id")
        .eq("id", existing.store_map_id)
        .maybeSingle();
      if (storeMap) {
        const { data: branch } = await auth.session.supabase
          .from("branches")
          .select("supermarket_id")
          .eq("id", storeMap.branch_id)
          .maybeSingle();
        if (!branch || !user.supermarketIds.includes(branch.supermarket_id)) {
          return apiError(403, "forbidden", "You do not have access to this store section.");
        }
      }
    }
  }

  const { error } = await auth.session.supabase.from("store_sections").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.store_section_deleted", tableName: "store_sections", recordPk: id });
  return apiOk();
}