import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";
import { checkStoreMapAccess } from "@/lib/auth/store-scope";

const uuidSchema = z.uuid();
const MAX_BYTES = 5 * 1024 * 1024;

// SVG is not accepted: it can carry scripts, and the floor plan is public.
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("stores.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) return apiError(400, "invalid_input", "Invalid id.");
  const supabase = auth.session.supabase;

  const access = await checkStoreMapAccess(supabase, auth.session.user, id);
  if (!access.ok) return apiError(access.status, access.status === 404 ? "not_found" : "forbidden", access.message);

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || typeof file === "string") {
    return apiError(400, "invalid_input", "Choose a floor plan image file.");
  }
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return apiError(400, "invalid_input", "Use a PNG, JPEG, or WebP image.");
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return apiError(400, "invalid_input", "The image must be 5 MB or smaller.");
  }

  const path = `${id}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from("store-floor-plans")
    .upload(path, file, { contentType: file.type, upsert: false, cacheControl: "3600" });
  if (uploadError) {
    return apiError(500, "upload_failed", "The image could not be uploaded.");
  }

  const { data: urlData } = supabase.storage
    .from("store-floor-plans")
    .getPublicUrl(path);

  const { data, error } = await supabase
    .from("store_maps")
    .update({ floor_plan_url: urlData.publicUrl })
    .eq("id", id)
    .select()
    .single();
  if (error) return dbErrorToResponse(error);

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.store_map_floor_plan_uploaded",
    tableName: "store_maps",
    recordPk: id,
    newData: data,
  });
  return apiOk({ item: data });
}
