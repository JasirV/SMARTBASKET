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
const bodySchema = z.object({ roleIds: z.array(z.uuid()).max(20) });

/**
 * Replaces the role assignments for a user.
 * Requires roles.manage. The database RPC enforces permission limits,
 * Super Admin protection, and the self-change block.
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const auth = await requireApiPermission("roles.manage");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, "invalid_input", "Invalid user id.");
  }

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return apiError(400, "invalid_input", "Invalid role list.");
  }

  const roleIds = Array.from(new Set(parsed.data.roleIds));

  const { error } = await auth.session.supabase.rpc("admin_set_user_roles", {
    p_user_id: id,
    p_role_ids: roleIds,
  });

  if (error) return rpcErrorToResponse(error);

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.user_roles_updated",
    tableName: "user_roles",
    recordPk: id,
    newData: { role_ids: roleIds },
  });

  return apiOk();
}
