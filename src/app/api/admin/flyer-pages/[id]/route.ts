import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  flyerId: z.uuid().optional(),
  pageNumber: z.number().int().min(1).optional(),
  imageUrl: z.string().url().optional().nullable(),
  widthPx: z.number().int().positive().optional().nullable(),
  heightPx: z.number().int().positive().optional().nullable(),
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
      .from("flyer_pages")
      .select("flyer_id")
      .eq("id", id)
      .maybeSingle();
    if (!existing) {
      return apiError(404, "not_found", "Not found.");
    }
    const { data: flyer } = await auth.session.supabase
      .from("flyers")
      .select("supermarket_id")
      .eq("id", existing.flyer_id)
      .maybeSingle();
    if (!flyer || !user.supermarketIds.includes(flyer.supermarket_id)) {
      return apiError(403, "forbidden", "You do not have access to this flyer page.");
    }
    if (v.flyerId) {
      const { data: newFlyer } = await auth.session.supabase
        .from("flyers")
        .select("supermarket_id")
        .eq("id", v.flyerId)
        .maybeSingle();
      if (!newFlyer || !user.supermarketIds.includes(newFlyer.supermarket_id)) {
        return apiError(403, "forbidden", "You do not have access to this flyer.");
      }
    }
  }
  const update: Record<string, unknown> = {};
  if (v.flyerId !== undefined) update.flyer_id = v.flyerId;
  if (v.pageNumber !== undefined) update.page_number = v.pageNumber;
  if (v.imageUrl !== undefined) update.image_url = v.imageUrl;
  if (v.widthPx !== undefined) update.width_px = v.widthPx;
  if (v.heightPx !== undefined) update.height_px = v.heightPx;
  const { data, error } = await auth.session.supabase.from("flyer_pages").update(update as never).eq("id", id).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.flyer_page_updated", tableName: "flyer_pages", recordPk: id, newData: data });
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
      .from("flyer_pages")
      .select("flyer_id")
      .eq("id", id)
      .maybeSingle();
    if (existing) {
      const { data: flyer } = await auth.session.supabase
        .from("flyers")
        .select("supermarket_id")
        .eq("id", existing.flyer_id)
        .maybeSingle();
      if (!flyer || !user.supermarketIds.includes(flyer.supermarket_id)) {
        return apiError(403, "forbidden", "You do not have access to this flyer page.");
      }
    }
  }

  const { error } = await auth.session.supabase.from("flyer_pages").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.flyer_page_deleted", tableName: "flyer_pages", recordPk: id });
  return apiOk();
}