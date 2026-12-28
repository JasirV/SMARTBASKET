import { z } from "zod";
import {
  apiError,
  apiOk,
  readJsonBody,
  requireApiPermission,
  requireSameOrigin,
  rpcErrorToResponse,
} from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const uuidSchema = z.uuid();
const bodySchema = z.object({ isActive: z.boolean() });

/** Activates or deactivates a user profile. Cannot change self or the last Super Admin. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const auth = await requireApiPermission("users.manage");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, "invalid_input", "Invalid user id.");
  }

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return apiError(400, "invalid_input", "Invalid request body.");
  }

  const { error } = await auth.session.supabase.rpc("admin_set_user_active", {
    p_user_id: id,
    p_is_active: parsed.data.isActive,
  });

  if (error) return rpcErrorToResponse(error);

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.user_active_updated",
    tableName: "profiles",
    recordPk: id,
    newData: { is_active: parsed.data.isActive },
  });

  return apiOk();
}
