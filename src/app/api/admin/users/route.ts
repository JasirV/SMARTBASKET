import { apiError, apiOk, requireApiPermission } from "@/lib/auth/api";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Lists user profiles with role assignments and supermarket scope.
 * Requires users.manage. Emails are read from Supabase Auth with the
 * server-only service-role client and never exposed to unauthorized callers.
 */
export async function GET() {
  const auth = await requireApiPermission("users.manage");
  if (!auth.ok) return auth.response;

  const { supabase } = auth.session;

  const [profilesResult, userRolesResult, scopeResult, rolesListResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, preferred_locale, is_active, created_at")
        .order("created_at", { ascending: true }),
      supabase.from("user_roles").select("user_id, role_id"),
      supabase.from("supermarket_managers").select("user_id, supermarket_id"),
      supabase.from("roles").select("id, name").order("name"),
    ]);

  if (profilesResult.error) {
    return apiError(500, "server_error", "Users could not be loaded.");
  }

  const emailById = new Map<string, string>();
  const admin = createSupabaseAdminClient();

  if (admin) {
    try {
      const { data } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      for (const user of data?.users ?? []) {
        if (user.email) emailById.set(user.id, user.email);
      }
    } catch {
      // Email is optional in the admin UI.
    }
  }

  const users = (profilesResult.data ?? []).map((profile) => ({
    id: profile.id,
    email: emailById.get(profile.id) ?? null,
    fullName: profile.full_name,
    preferredLocale: profile.preferred_locale,
    isActive: profile.is_active,
    createdAt: profile.created_at,
    roleIds: (userRolesResult.data ?? [])
      .filter((row) => row.user_id === profile.id)
      .map((row) => row.role_id),
    supermarketIds: (scopeResult.data ?? [])
      .filter((row) => row.user_id === profile.id)
      .map((row) => row.supermarket_id),
  }));

  return apiOk({
    users,
    roles: rolesListResult.data ?? [],
  });
}
