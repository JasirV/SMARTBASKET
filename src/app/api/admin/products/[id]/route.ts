import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  categoryId: z.uuid().optional().nullable(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
  nameEn: z.string().min(1).max(160).optional(),
  nameAr: z.string().min(1).max(160).optional(),
  brand: z.string().max(80).optional().nullable(),
  barcode: z.string().regex(/^[0-9]{8,14}$/).optional().nullable(),
  unit: z.enum(["piece","g","kg","ml","l","pack","box","bag","bottle","can","jar","tub","carton","roll"]).optional(),
  quantity: z.number().positive().optional(),
  descriptionEn: z.string().max(2000).optional().nullable(),
  descriptionAr: z.string().max(2000).optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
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
  if (v.categoryId !== undefined) update.category_id = v.categoryId;
  if (v.slug !== undefined) update.slug = v.slug;
  if (v.nameEn !== undefined) update.name_en = v.nameEn;
  if (v.nameAr !== undefined) update.name_ar = v.nameAr;
  if (v.brand !== undefined) update.brand = v.brand;
  if (v.barcode !== undefined) update.barcode = v.barcode;
  if (v.unit !== undefined) update.unit = v.unit;
  if (v.quantity !== undefined) update.quantity = v.quantity;
  if (v.descriptionEn !== undefined) update.description_en = v.descriptionEn;
  if (v.descriptionAr !== undefined) update.description_ar = v.descriptionAr;
  if (v.imageUrl !== undefined) update.image_url = v.imageUrl;
  if (v.isActive !== undefined) update.is_active = v.isActive;

  const { data, error } = await auth.session.supabase.from("products").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.product_updated", tableName: "products", recordPk: id, newData: data });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("products.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const { error } = await auth.session.supabase.from("products").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.product_deleted", tableName: "products", recordPk: id });
  return apiOk();
}