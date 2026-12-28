import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  branchId: z.uuid().optional(),
  nameEn: z.string().min(1).max(80).optional(),
  nameAr: z.string().min(1).max(80).optional(),
  widthM: z.number().positive().optional().nullable(),
  heightM: z.number().positive().optional().nullable(),
  isActive: z.boolean().optional(),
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
      .from("store_maps")
      .select("branch_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing) {
      return apiError(404, "not_found", "Not found.");
    }
    const { data: branch } = await auth.session.supabase
      .from("branches")
      .select("supermarket_id")
      .eq("id", existing.branch_id)
      .maybeSingle();
    if (!branch || !user.supermarketIds.includes(branch.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this store map.");
    }
    if (v.branchId) {
      const { data: newBranch } = await auth.session.supabase
        .from("branches")
        .select("supermarket_id")
        .eq("id", v.branchId)
        .maybeSingle();
      if (!newBranch || !user.supermarketIds.includes(newBranch.supermarket_id)) {
        return apiError(403, "forbidden", "You do not have access to this branch.");
      }
    }
  }
  const update: Record<string, unknown> = {};
  if (v.branchId !== undefined) update.branch_id = v.branchId;
  if (v.nameEn !== undefined) update.name_en = v.nameEn;
  if (v.nameAr !== undefined) update.name_ar = v.nameAr;
  if (v.widthM !== undefined) update.width_m = v.widthM;
  if (v.heightM !== undefined) update.height_m = v.heightM;
  if (v.isActive !== undefined) update.is_active = v.isActive;
  const { data, error } = await auth.session.supabase.from("store_maps").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.store_map_updated", tableName: "store_maps", recordPk: id, newData: data });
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
      .from("store_maps")
      .select("branch_id")
      .eq("id", id)
      .maybeSingle();
    if (existing) {
      const { data: branch } = await auth.session.supabase
        .from("branches")
        .select("supermarket_id")
        .eq("id", existing.branch_id)
        .maybeSingle();
      if (!branch || !user.supermarketIds.includes(branch.supermarket_id)) {
        return apiError(403, "forbidden", "You do not have access to this store map.");
      }
    }
  }

  const { error } = await auth.session.supabase.from("store_maps").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.store_map_deleted", tableName: "store_maps", recordPk: id });
  return apiOk();
}