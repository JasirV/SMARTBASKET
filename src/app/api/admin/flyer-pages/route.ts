import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  flyerId: z.uuid(),
  pageNumber: z.number().int().min(1),
  imageUrl: z.string().url().optional().nullable(),
  widthPx: z.number().int().positive().optional().nullable(),
  heightPx: z.number().int().positive().optional().nullable(),
});

export async function GET(request: Request) {
  const auth = await requireApiPermission("flyers.manage");
  if (!auth.ok) return auth.response;
  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");

  let allowedFlyerIds: string[] | null = null;
  if (isManager) {
    const { data: flyers } = await auth.session.supabase
      .from("flyers")
      .select("id")
      .in("supermarket_id", user.supermarketIds);
    allowedFlyerIds = (flyers ?? []).map((f) => f.id);
    if (allowedFlyerIds.length === 0) return apiOk({ items: [] });
  }

  const url = new URL(request.url);
  const flyerId = url.searchParams.get("flyerId");
  let q = auth.session.supabase.from("flyer_pages").select("*").order("page_number");
  if (flyerId) q = q.eq("flyer_id", flyerId);
  if (allowedFlyerIds) q = q.in("flyer_id", allowedFlyerIds);
  const { data, error } = await q;
  if (error) return apiError(500, "server_error", "Flyer pages could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("flyers.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid flyer page data.");
  const v = parsed.data;

  const user = auth.session.user;
  const isManager =
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin");
  if (isManager) {
    const { data: flyer } = await auth.session.supabase
      .from("flyers")
      .select("supermarket_id")
      .eq("id", v.flyerId)
      .maybeSingle();
    if (!flyer || !user.supermarketIds.includes(flyer.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this flyer.");
    }
  }
  const { data, error } = await auth.session.supabase.from("flyer_pages").insert({
    flyer_id: v.flyerId,
    page_number: v.pageNumber,
    image_url: v.imageUrl ?? null,
    width_px: v.widthPx ?? null,
    height_px: v.heightPx ?? null,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.flyer_page_created", tableName: "flyer_pages", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}