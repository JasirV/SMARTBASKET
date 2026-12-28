import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  supermarketId: z.uuid().optional(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
  nameEn: z.string().min(1).max(120).optional(),
  nameAr: z.string().min(1).max(120).optional(),
  emirate: z.enum(["Abu Dhabi","Dubai","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"]).optional(),
  area: z.string().max(120).optional().nullable(),
  addressLine: z.string().max(240).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  phone: z.string().max(32).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("supermarkets.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager) {
    const { data: existing } = await auth.session.supabase
      .from("branches")
      .select("supermarket_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || !user.supermarketIds.includes(existing.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this branch.");
    }
    if (parsed.data.supermarketId && !user.supermarketIds.includes(parsed.data.supermarketId)) {
      return apiError(403, "forbidden", "You do not have access to this supermarket.");
    }
  }
  const v = parsed.data;
  const update: Record<string, unknown> = {};
  if (v.supermarketId !== undefined) update.supermarket_id = v.supermarketId;
  if (v.slug !== undefined) update.slug = v.slug;
  if (v.nameEn !== undefined) update.name_en = v.nameEn;
  if (v.nameAr !== undefined) update.name_ar = v.nameAr;
  if (v.emirate !== undefined) update.emirate = v.emirate;
  if (v.area !== undefined) update.area = v.area;
  if (v.addressLine !== undefined) update.address_line = v.addressLine;
  if (v.latitude !== undefined) update.latitude = v.latitude;
  if (v.longitude !== undefined) update.longitude = v.longitude;
  if (v.phone !== undefined) update.phone = v.phone;
  if (v.isActive !== undefined) update.is_active = v.isActive;

  const { data, error } = await auth.session.supabase.from("branches").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.branch_updated", tableName: "branches", recordPk: id, newData: data });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("supermarkets.manage");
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
      .from("branches")
      .select("supermarket_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || !user.supermarketIds.includes(existing.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this branch.");
    }
  }

  const { error } = await auth.session.supabase.from("branches").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.branch_deleted", tableName: "branches", recordPk: id });
  return apiOk();
}