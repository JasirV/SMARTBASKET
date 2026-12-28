import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { checkStoreMapAccess, sectionMapId } from "@/lib/auth/store-scope";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  storeSectionId: z.uuid().optional(),
  shelfLabel: z.string().max(40).optional().nullable(),
  notes: z.string().max(300).optional().nullable(),
  isPrimary: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");
  const v = parsed.data;
  const supabase = auth.session.supabase;

  const { data: existing } = await supabase.from("product_locations").select("*").eq("id", id).maybeSingle();
  if (!existing) return apiError(404, "not_found", "Product location not found.");

  const currentMapId = await sectionMapId(supabase, existing.store_section_id);
  if (currentMapId) {
    const access = await checkStoreMapAccess(supabase, auth.session.user, currentMapId);
    if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);
  }
  if (v.storeSectionId) {
    const newMapId = await sectionMapId(supabase, v.storeSectionId);
    if (!newMapId) return apiError(404, "not_found", "Store section not found.");
    const access = await checkStoreMapAccess(supabase, auth.session.user, newMapId);
    if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);
  }

  const update: Record<string, unknown> = {};
  if (v.storeSectionId !== undefined) update.store_section_id = v.storeSectionId;
  if (v.shelfLabel !== undefined) update.shelf_label = v.shelfLabel;
  if (v.notes !== undefined) update.notes = v.notes;
  if (v.isPrimary !== undefined) update.is_primary = v.isPrimary;

  const { data, error } = await supabase
    .from("product_locations")
    .update(update as never)
    .eq("id", id)
    .select()
    .single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.product_location_updated",
    tableName: "product_locations",
    recordPk: id,
    newData: data,
  });
  return apiOk({ item: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const supabase = auth.session.supabase;

  const { data: existing } = await supabase.from("product_locations").select("store_section_id").eq("id", id).maybeSingle();
  if (!existing) return apiError(404, "not_found", "Product location not found.");

  const mapId = await sectionMapId(supabase, existing.store_section_id);
  if (mapId) {
    const access = await checkStoreMapAccess(supabase, auth.session.user, mapId);
    if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);
  }

  const { error } = await supabase.from("product_locations").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.product_location_deleted",
    tableName: "product_locations",
    recordPk: id,
  });
  return apiOk();
}
