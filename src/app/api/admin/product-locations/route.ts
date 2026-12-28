import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { allowedStoreMapIds, checkStoreMapAccess, sectionMapId } from "@/lib/auth/store-scope";

const bodySchema = z.object({
  productId: z.uuid(),
  storeSectionId: z.uuid(),
  shelfLabel: z.string().max(40).optional().nullable(),
  notes: z.string().max(300).optional().nullable(),
  isPrimary: z.boolean().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const supabase = auth.session.supabase;
  const allowed = await allowedStoreMapIds(supabase, auth.session.user);
  if (allowed && allowed.length === 0) return apiOk({ items: [] });

  const url = new URL(request.url);
  const mapId = url.searchParams.get("storeMapId");
  let sectionQuery = supabase.from("store_sections").select("id");
  if (mapId) {
    if (allowed && !allowed.includes(mapId)) return apiOk({ items: [] });
    sectionQuery = sectionQuery.eq("store_map_id", mapId);
  } else if (allowed) {
    sectionQuery = sectionQuery.in("store_map_id", allowed);
  }
  const { data: sections, error: sectionError } = await sectionQuery;
  if (sectionError) return apiError(500, "server_error", "Product locations could not be loaded.");
  const sectionIds = (sections ?? []).map((section) => section.id);
  if (sectionIds.length === 0) return apiOk({ items: [] });

  const { data, error } = await supabase
    .from("product_locations")
    .select("*")
    .in("store_section_id", sectionIds);
  if (error) return apiError(500, "server_error", "Product locations could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid product location data.");
  const v = parsed.data;
  const supabase = auth.session.supabase;

  const mapId = await sectionMapId(supabase, v.storeSectionId);
  if (!mapId) return apiError(404, "not_found", "Store section not found.");
  const access = await checkStoreMapAccess(supabase, auth.session.user, mapId);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  const { data, error } = await supabase
    .from("product_locations")
    .insert({
      product_id: v.productId,
      store_section_id: v.storeSectionId,
      shelf_label: v.shelfLabel ?? null,
      notes: v.notes ?? null,
      is_primary: v.isPrimary ?? false,
    })
    .select()
    .single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.product_location_created",
    tableName: "product_locations",
    recordPk: data.id,
    newData: data,
  });
  return apiOk({ item: data }, 201);
}
