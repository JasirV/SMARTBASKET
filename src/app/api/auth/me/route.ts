import { apiOk, authenticateApi } from "@/lib/auth/api";

/**
 * Returns the server-derived identity for the current session.
 * Role and permission values come from the database, never from the client.
 */
export async function GET() {
  const auth = await authenticateApi();
  if (!auth.ok) return auth.response;

  const { user } = auth.session;

  return apiOk({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      roles: user.roles,
      permissions: user.permissions,
      supermarketIds: user.supermarketIds,
      isSuperAdmin: user.isSuperAdmin,
    },
  });
}
