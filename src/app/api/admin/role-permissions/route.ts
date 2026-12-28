import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const assignSchema = z.object({ roleId: z.uuid(), permissionId: z.uuid() });

export async function GET() {
  const auth = await requireApiPermission("roles.manage");
  if (!auth.ok) return auth.response;
  const { data, error } = await auth.session.supabase.from("role_permissions").select("*");
  if (error) return apiError(500, "server_error", "Role permissions could not be loaded.");
  return apiOk({ items: data ?? [] });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("roles.manage");
  if (!auth.ok) return auth.response;
  const parsed = assignSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");
  const { roleId, permissionId } = parsed.data;
  const { error } = await auth.session.supabase.from("role_permissions").insert({ role_id: roleId, permission_id: permissionId });
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.role_permission_assigned", tableName: "role_permissions", recordPk: `${roleId}:${permissionId}` });
  return apiOk({}, 201);
}

export async function DELETE(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("roles.manage");
  if (!auth.ok) return auth.response;
  const parsed = assignSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid data.");
  const { roleId, permissionId } = parsed.data;
  const { error } = await auth.session.supabase.from("role_permissions").delete().eq("role_id", roleId).eq("permission_id", permissionId);
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.role_permission_removed", tableName: "role_permissions", recordPk: `${roleId}:${permissionId}` });
  return apiOk();
}