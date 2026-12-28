import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { checkStoreMapAccess } from "@/lib/auth/store-scope";

const uuidSchema = z.uuid();
const bodySchema = z.object({
  fromNodeId: z.uuid().optional(),
  toNodeId: z.uuid().optional(),
  distanceM: z.number().positive().optional().nullable(),
  isBidirectional: z.boolean().optional(),
  isAccessible: z.boolean().optional(),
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

  const { data: existing } = await supabase.from("navigation_edges").select("*").eq("id", id).maybeSingle();
  if (!existing) return apiError(404, "not_found", "Navigation edge not found.");

  const access = await checkStoreMapAccess(supabase, auth.session.user, existing.store_map_id);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  const fromNodeId = v.fromNodeId ?? existing.from_node_id;
  const toNodeId = v.toNodeId ?? existing.to_node_id;
  if (fromNodeId === toNodeId) return apiError(400, "invalid_input", "An edge needs two different nodes.");
  if (v.fromNodeId || v.toNodeId) {
    const { data: nodes } = await supabase
      .from("navigation_nodes")
      .select("id")
      .eq("store_map_id", existing.store_map_id)
      .in("id", [fromNodeId, toNodeId]);
    if ((nodes ?? []).length !== 2) {
      return apiError(400, "invalid_input", "Both nodes must be on the same store map.");
    }
  }

  const update: Record<string, unknown> = {};
  if (v.fromNodeId !== undefined) update.from_node_id = v.fromNodeId;
  if (v.toNodeId !== undefined) update.to_node_id = v.toNodeId;
  if (v.distanceM !== undefined) update.distance_m = v.distanceM;
  if (v.isBidirectional !== undefined) update.is_bidirectional = v.isBidirectional;
  if (v.isAccessible !== undefined) update.is_accessible = v.isAccessible;

  const { data, error } = await supabase
    .from("navigation_edges")
    .update(update as never)
    .eq("id", id)
    .select()
    .single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.navigation_edge_updated",
    tableName: "navigation_edges",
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

  const { data: existing } = await supabase.from("navigation_edges").select("store_map_id").eq("id", id).maybeSingle();
  if (!existing) return apiError(404, "not_found", "Navigation edge not found.");

  const access = await checkStoreMapAccess(supabase, auth.session.user, existing.store_map_id);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  const { error } = await supabase.from("navigation_edges").delete().eq("id", id);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.navigation_edge_deleted",
    tableName: "navigation_edges",
    recordPk: id,
  });
  return apiOk();
}
