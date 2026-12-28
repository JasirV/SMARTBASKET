import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  productId: z.uuid(),
  supermarketId: z.uuid(),
  branchId: z.uuid().optional().nullable(),
  flyerId: z.uuid().optional().nullable(),
  flyerPageId: z.uuid().optional().nullable(),
  titleEn: z.string().max(160).optional().nullable(),
  titleAr: z.string().max(160).optional().nullable(),
  offerPrice: z.number().min(0),
  regularPrice: z.number().min(0).optional().nullable(),
  currency: z.string().optional(),
  validFrom: z.string(),
  validTo: z.string(),
  isActive: z.boolean().optional(),
  sourceId: z.uuid().optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiPermission("offers.manage");
  if (!auth.ok) return auth.response;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  let query = auth.session.supabase
    .from("offers")
    .select("*")
    .order("valid_to", { ascending: false });
  if (isManager) query = query.in("supermarket_id", user.supermarketIds);
  const { data, error } = await query;
  if (error) return apiError(500, "server_error", "Offers could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("offers.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid offer data.");
  const v = parsed.data;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager && !user.supermarketIds.includes(v.supermarketId)) {
    return apiError(403, "forbidden", "You do not have access to this supermarket.");
  }
  const { data, error } = await auth.session.supabase.from("offers").insert({
    product_id: v.productId,
    supermarket_id: v.supermarketId,
    branch_id: v.branchId ?? null,
    flyer_id: v.flyerId ?? null,
    flyer_page_id: v.flyerPageId ?? null,
    title_en: v.titleEn ?? null,
    title_ar: v.titleAr ?? null,
    offer_price: v.offerPrice,
    regular_price: v.regularPrice ?? null,
    currency: v.currency ?? "AED",
    valid_from: v.validFrom,
    valid_to: v.validTo,
    is_active: v.isActive ?? true,
    source_id: v.sourceId ?? null,
    source_url: v.sourceUrl ?? null,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.offer_created", tableName: "offers", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}