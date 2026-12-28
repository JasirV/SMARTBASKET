import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { checkStoreMapAccess } from "@/lib/auth/store-scope";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  storeSectionId: z.uuid().optional().nullable(),
  nodeType: z.enum(["entrance", "exit", "waypoint", "junction", "checkout", "elevator", "stairs", "section"]).optional(),
  label: z.string().max(80).optional().nullable(),
  x: z.number().min(0).optional(),
  y: z.number().min(0).optional(),
  isWalkable: z.boolean().optional(),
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

  const { data: existing } = await supabase.from("navigation_nodes").select("*").eq("id", id).maybeSingle();
  if (!existing) return apiError(404, "not_found", "Navigation node not found.");

  const access = await checkStoreMapAccess(supabase, auth.session.user, existing.store_map_id);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  if (v.storeSectionId) {
    const { data: section } = await supabase
      .from("store_sections")
      .select("store_map_id")
      .eq("id", v.storeSectionId)
      .maybeSingle();
    if (!section || section.store_map_id !== existing.store_map_id) {
      return apiError(400, "invalid_input", "The section is not on this store map.");
    }
  }

  const update: Record<string, unknown> = {};
  if (v.storeSectionId !== undefined) update.store_section_id = v.storeSectionId;
  if (v.nodeType !== undefined) update.node_type = v.nodeType;
  if (v.label !== undefined) update.label = v.label;
  if (v.x !== undefined) update.x = v.x;
  if (v.y !== undefined) update.y = v.y;
  if (v.isWalkable !== undefined) update.is_walkable = v.isWalkable;

  const { data, error } = await supabase
    .from("navigation_nodes")
    .update(update as never)
    .eq("id", id)
    .select()
    .single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.navigation_node_updated",
    tableName: "navigation_nodes",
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

  const { data: existing } = await supabase.from("navigation_nodes").select("store_map_id").eq("id", id).maybeSingle();
  if (!existing) return apiError(404, "not_found", "Navigation node not found.");

  const access = await checkStoreMapAccess(supabase, auth.session.user, existing.store_map_id);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  const { error } = await supabase.from("navigation_nodes").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.navigation_node_deleted",
    tableName: "navigation_nodes",
    recordPk: id,
  });
  return apiOk();
}

