import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { allowedStoreMapIds, checkStoreMapAccess } from "@/lib/auth/store-scope";

const bodySchema = z.object({
  storeMapId: z.uuid(),
  storeSectionId: z.uuid().optional().nullable(),
  nodeType: z.enum(["entrance", "exit", "waypoint", "junction", "checkout", "elevator", "stairs", "section"]).optional(),
  label: z.string().max(80).optional().nullable(),
  x: z.number().min(0),
  y: z.number().min(0),
  isWalkable: z.boolean().optional(),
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

  let query = supabase.from("navigation_nodes").select("*").order("created_at");
  if (mapId) query = query.eq("store_map_id", mapId);
  if (allowed) query = query.in("store_map_id", allowed);
  const { data, error } = await query;
  if (error) return apiError(500, "server_error", "Navigation nodes could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid navigation node data.");
  const v = parsed.data;
  const supabase = auth.session.supabase;

  const access = await checkStoreMapAccess(supabase, auth.session.user, v.storeMapId);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  if (v.storeSectionId) {
    const { data: section } = await supabase
      .from("store_sections")
      .select("store_map_id")
      .eq("id", v.storeSectionId)
      .maybeSingle();
    if (!section || section.store_map_id !== v.storeMapId) {
      return apiError(400, "invalid_input", "The section is not on this store map.");
    }
  }

  const { data, error } = await supabase
    .from("navigation_nodes")
    .insert({
      store_map_id: v.storeMapId,
      store_section_id: v.storeSectionId ?? null,
      node_type: v.nodeType ?? "waypoint",
      label: v.label ?? null,
      x: v.x,
      y: v.y,
      is_walkable: v.isWalkable ?? true,
    })
    .select()
    .single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.navigation_node_created",
    tableName: "navigation_nodes",
    recordPk: data.id,
    newData: data,
  });
  return apiOk({ item: data }, 201);
}
