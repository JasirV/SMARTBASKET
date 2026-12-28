import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { allowedStoreMapIds, checkStoreMapAccess } from "@/lib/auth/store-scope";

const bodySchema = z.object({
  storeMapId: z.uuid(),
  fromNodeId: z.uuid(),
  toNodeId: z.uuid(),
  distanceM: z.number().positive().optional().nullable(),
  isBidirectional: z.boolean().optional(),
  isAccessible: z.boolean().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const supabase = auth.session.supabase;
  const allowed = await allowedStoreMapIds(supabase, auth.session.user);
  if (allowed && allowed.length === 0) return apiOk({ items: [] });

  const url = new URL(request.url);
  const mapId = url.searchParams.get("storeMapId");
  if (mapId && allowed && !allowed.includes(mapId)) return apiOk({ items: [] });

  let query = supabase.from("navigation_edges").select("*").order("created_at");
  if (mapId) query = query.eq("store_map_id", mapId);
  if (allowed) query = query.in("store_map_id", allowed);
  const { data, error } = await query;
  if (error) return apiError(500, "server_error", "Navigation edges could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid navigation edge data.");
  const v = parsed.data;
  if (v.fromNodeId === v.toNodeId) return apiError(400, "invalid_input", "An edge needs two different nodes.");
  const supabase = auth.session.supabase;

  const access = await checkStoreMapAccess(supabase, auth.session.user, v.storeMapId);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  const { data: nodes } = await supabase
    .from("navigation_nodes")
    .select("id, x, y")
    .eq("store_map_id", v.storeMapId)
    .in("id", [v.fromNodeId, v.toNodeId]);
  const from = (nodes ?? []).find((node) => node.id === v.fromNodeId);
  const to = (nodes ?? []).find((node) => node.id === v.toNodeId);
  if (!from || !to) {
    return apiError(400, "invalid_input", "Both nodes must be on the same store map.");
  }

  const distance =
    v.distanceM ?? Math.round(Math.hypot(from.x - to.x, from.y - to.y) * 100) / 100;

  const { data, error } = await supabase
    .from("navigation_edges")
    .insert({
      store_map_id: v.storeMapId,
      from_node_id: v.fromNodeId,
      to_node_id: v.toNodeId,
      distance_m: distance > 0 ? distance : null,
      is_bidirectional: v.isBidirectional ?? true,
      is_accessible: v.isAccessible ?? true,
    })
    .select()
    .single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.navigation_edge_created",
    tableName: "navigation_edges",
    recordPk: data.id,
    newData: data,
  });
  return apiOk({ item: data }, 201);
}
