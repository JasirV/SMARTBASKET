import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  parentId: z.uuid().optional().nullable(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
  nameEn: z.string().min(1).max(120).optional(),
  nameAr: z.string().min(1).max(120).optional(),
  icon: z.string().max(60).optional().nullable(),
  displayOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("products.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");
  const v = parsed.data;
  const update: Record<string, unknown> = {};
  if (v.parentId !== undefined) update.parent_id = v.parentId;
  if (v.slug !== undefined) update.slug = v.slug;
  if (v.nameEn !== undefined) update.name_en = v.nameEn;
  if (v.nameAr !== undefined) update.name_ar = v.nameAr;
  if (v.icon !== undefined) update.icon = v.icon;
  if (v.displayOrder !== undefined) update.display_order = v.displayOrder;
  if (v.isActive !== undefined) update.is_active = v.isActive;
  const { data, error } = await auth.session.supabase.from("categories").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.category_updated", tableName: "categories", recordPk: id, newData: data });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("products.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const { error } = await auth.session.supabase.from("categories").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.category_deleted", tableName: "categories", recordPk: id });
  return apiOk();
}