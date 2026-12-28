import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  supermarketId: z.uuid().optional(),
  titleEn: z.string().min(1).max(160).optional(),
  titleAr: z.string().min(1).max(160).optional(),
  descriptionEn: z.string().max(2000).optional().nullable(),
  descriptionAr: z.string().max(2000).optional().nullable(),
  status: z.enum(["draft","published","archived"]).optional(),
  validFrom: z.string().optional(),
  validTo: z.string().optional(),
  coverImageUrl: z.string().url().optional().nullable(),
  sourceId: z.uuid().optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("flyers.manage");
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
      .from("flyers")
      .select("supermarket_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || !user.supermarketIds.includes(existing.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this flyer.");
    }
    if (v.supermarketId && !user.supermarketIds.includes(v.supermarketId)) {
      return apiError(403, "forbidden", "You do not have access to this supermarket.");
    }
  }
  const update: Record<string, unknown> = {};
  if (v.supermarketId !== undefined) update.supermarket_id = v.supermarketId;
  if (v.titleEn !== undefined) update.title_en = v.titleEn;
  if (v.titleAr !== undefined) update.title_ar = v.titleAr;
  if (v.descriptionEn !== undefined) update.description_en = v.descriptionEn;
  if (v.descriptionAr !== undefined) update.description_ar = v.descriptionAr;
  if (v.status !== undefined) {
    update.status = v.status;
    if (v.status === "published") update.published_at = new Date().toISOString();
  }
  if (v.validFrom !== undefined) update.valid_from = v.validFrom;
  if (v.validTo !== undefined) update.valid_to = v.validTo;
  if (v.coverImageUrl !== undefined) update.cover_image_url = v.coverImageUrl;
  if (v.sourceId !== undefined) update.source_id = v.sourceId;
  if (v.sourceUrl !== undefined) update.source_url = v.sourceUrl;

  const { data, error } = await auth.session.supabase.from("flyers").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.flyer_updated", tableName: "flyers", recordPk: id, newData: data });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("flyers.manage");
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
      .from("flyers")
      .select("supermarket_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || !user.supermarketIds.includes(existing.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this flyer.");
    }
  }

  const { error } = await auth.session.supabase.from("flyers").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.flyer_deleted", tableName: "flyers", recordPk: id });
  return apiOk();
}