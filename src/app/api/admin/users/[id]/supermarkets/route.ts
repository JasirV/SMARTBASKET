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
const bodySchema = z.object({ supermarketIds: z.array(z.uuid()).max(100) });

/**
 * Replaces the supermarkets a manager is assigned to.
 * Requires users.manage.
 */
export async function PUT(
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
    return apiError(400, "invalid_input", "Invalid supermarket list.");
  }

  const supermarketIds = Array.from(new Set(parsed.data.supermarketIds));

  const { error } = await auth.session.supabase.rpc(
    "admin_set_manager_supermarkets",
    { p_user_id: id, p_supermarket_ids: supermarketIds },
  );

  if (error) return rpcErrorToResponse(error);

  await writeAuditLog({
    actorUserId: auth.session.user.id,
    action: "admin.user_supermarkets_updated",
    tableName: "supermarket_managers",
    recordPk: id,
    newData: { supermarket_ids: supermarketIds },
  });

  return apiOk();
}
