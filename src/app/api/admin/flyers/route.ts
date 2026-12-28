import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  supermarketId: z.uuid(),
  titleEn: z.string().min(1).max(160),
  titleAr: z.string().min(1).max(160),
  descriptionEn: z.string().max(2000).optional().nullable(),
  descriptionAr: z.string().max(2000).optional().nullable(),
  status: z.enum(["draft","published","archived"]).optional(),
  validFrom: z.string(),
  validTo: z.string(),
  coverImageUrl: z.string().url().optional().nullable(),
  sourceId: z.uuid().optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiPermission("flyers.manage");
  if (!auth.ok) return auth.response;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  let query = auth.session.supabase
    .from("flyers")
    .select("*")
    .order("valid_to", { ascending: false });
  if (isManager) query = query.in("supermarket_id", user.supermarketIds);
  const { data, error } = await query;
  if (error) return apiError(500, "server_error", "Flyers could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("flyers.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid flyer data.");
  const v = parsed.data;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager && !user.supermarketIds.includes(v.supermarketId)) {
    return apiError(403, "forbidden", "You do not have access to this supermarket.");
  }
  const { data, error } = await auth.session.supabase.from("flyers").insert({
    supermarket_id: v.supermarketId,
    title_en: v.titleEn,
    title_ar: v.titleAr,
    description_en: v.descriptionEn ?? null,
    description_ar: v.descriptionAr ?? null,
    status: v.status ?? "draft",
    valid_from: v.validFrom,
    valid_to: v.validTo,
    cover_image_url: v.coverImageUrl ?? null,
    source_id: v.sourceId ?? null,
    source_url: v.sourceUrl ?? null,
    published_at: v.status === "published" ? new Date().toISOString() : null,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.flyer_created", tableName: "flyers", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}