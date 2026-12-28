import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  productId: z.uuid().optional(),
  supermarketId: z.uuid().optional(),
  branchId: z.uuid().optional().nullable(),
  flyerId: z.uuid().optional().nullable(),
  flyerPageId: z.uuid().optional().nullable(),
  titleEn: z.string().max(160).optional().nullable(),
  titleAr: z.string().max(160).optional().nullable(),
  offerPrice: z.number().min(0).optional(),
  regularPrice: z.number().min(0).optional().nullable(),
  validFrom: z.string().optional(),
  validTo: z.string().optional(),
  isActive: z.boolean().optional(),
  sourceId: z.uuid().optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("offers.manage");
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
      .from("offers")
      .select("supermarket_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || !user.supermarketIds.includes(existing.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this offer.");
    }
    if (v.supermarketId && !user.supermarketIds.includes(v.supermarketId)) {
      return apiError(403, "forbidden", "You do not have access to this supermarket.");
    }
  }
  const update: Record<string, unknown> = {};
  if (v.productId !== undefined) update.product_id = v.productId;
  if (v.supermarketId !== undefined) update.supermarket_id = v.supermarketId;
  if (v.branchId !== undefined) update.branch_id = v.branchId;
  if (v.flyerId !== undefined) update.flyer_id = v.flyerId;
  if (v.flyerPageId !== undefined) update.flyer_page_id = v.flyerPageId;
  if (v.titleEn !== undefined) update.title_en = v.titleEn;
  if (v.titleAr !== undefined) update.title_ar = v.titleAr;
  if (v.offerPrice !== undefined) update.offer_price = v.offerPrice;
  if (v.regularPrice !== undefined) update.regular_price = v.regularPrice;
  if (v.validFrom !== undefined) update.valid_from = v.validFrom;
  if (v.validTo !== undefined) update.valid_to = v.validTo;
  if (v.isActive !== undefined) update.is_active = v.isActive;
  if (v.sourceId !== undefined) update.source_id = v.sourceId;
  if (v.sourceUrl !== undefined) update.source_url = v.sourceUrl;

  const { data, error } = await auth.session.supabase.from("offers").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.offer_updated", tableName: "offers", recordPk: id, newData: data });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("offers.manage");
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
      .from("offers")
      .select("supermarket_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing || !user.supermarketIds.includes(existing.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this offer.");
    }
  }

  const { error } = await auth.session.supabase.from("offers").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.offer_deleted", tableName: "offers", recordPk: id });
  return apiOk();
}