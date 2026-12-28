import { z } from "zod";
import {
  apiError,
  apiOk,
  dbErrorToResponse,
  readJsonBody,
  requireApiPermission,
  requireSameOrigin,
} from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
  nameEn: z.string().min(1).max(120).optional(),
  nameAr: z.string().min(1).max(120).optional(),
  descriptionEn: z.string().max(500).optional().nullable(),
  descriptionAr: z.string().max(500).optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
  websiteUrl: z.string().url().optional().nullable(),
  displayOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const auth = await requireApiPermission("supermarkets.manage");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success)
    return apiError(400, "invalid_input", "Invalid id.");

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager && !user.supermarketIds.includes(id)) {
    return apiError(403, "forbidden", "You do not have access to this supermarket.");
  }

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");

  const v = parsed.data;
  const update: Record<string, unknown> = {};
  if (v.slug !== undefined) update.slug = v.slug;
  if (v.nameEn !== undefined) update.name_en = v.nameEn;
  if (v.nameAr !== undefined) update.name_ar = v.nameAr;
  if (v.descriptionEn !== undefined) update.description_en = v.descriptionEn;
  if (v.descriptionAr !== undefined) update.description_ar = v.descriptionAr;
  if (v.logoUrl !== undefined) update.logo_url = v.logoUrl;
  if (v.websiteUrl !== undefined) update.website_url = v.websiteUrl;
  if (v.displayOrder !== undefined) update.display_order = v.displayOrder;
  if (v.isActive !== undefined) update.is_active = v.isActive;

  const { data, error } = await auth.session.supabase
    .from("supermarkets")
    .update(update as never)
    .eq("id", id)
    .select()
    .single();

  if (error) return dbErrorToResponse(error);

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.supermarket_updated",
    tableName: "supermarkets",
    recordPk: id,
    newData: data,
  });

  return apiOk({ item: data });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const auth = await requireApiPermission("supermarkets.manage");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success)
    return apiError(400, "invalid_input", "Invalid id.");

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager) {
    return apiError(403, "forbidden", "Only administrators can delete supermarkets.");
  }

  const { error } = await auth.session.supabase
    .from("supermarkets")
    .delete()
    .eq("id", id);

  if (error) return dbErrorToResponse(error);

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.supermarket_deleted",
    tableName: "supermarkets",
    recordPk: id,
  });

  return apiOk();
}