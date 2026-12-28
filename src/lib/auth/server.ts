import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import {
  hasPermission,
  isPermissionCode,
  isRoleName,
  type PermissionCode,
  type RoleName,
} from "./permissions";

/**
 * Server-derived identity for the current request.
 * Never build this object from client input, cookies, or user metadata.
 */
export interface AuthUser {
  id: string;
  email: string | null;
  fullName: string | null;
  preferredLocale: string;
  isActive: boolean;
  roles: RoleName[];
  permissions: PermissionCode[];
  supermarketIds: string[];
  isSuperAdmin: boolean;
}

export type AuthContext = {
  configured: boolean;
  user: AuthUser | null;
};

/**
 * Validates the session with Supabase Auth (getUser) and loads the profile,
 * roles, permissions, and supermarket assignments from the database.
 *
 * Inactive accounts get no roles, permissions, or supermarket scope.
 */
export async function loadAuthUser(
  supabase: SupabaseClient<Database>,
): Promise<AuthUser | null> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, preferred_locale, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return null;

  const base: AuthUser = {
    id: user.id,
    email: user.email ?? null,
    fullName: profile.full_name,
    preferredLocale: profile.preferred_locale,
    isActive: profile.is_active,
    roles: [],
    permissions: [],
    supermarketIds: [],
    isSuperAdmin: false,
  };

  if (!profile.is_active) return base;

  const { data: assignments } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", user.id);

  const roleIds = Array.from(
    new Set((assignments ?? []).map((row) => row.role_id)),
  );

  if (roleIds.length === 0) return base;

  const { data: roleRows } = await supabase
    .from("roles")
    .select("id, name")
    .in("id", roleIds);

  const roles = (roleRows ?? [])
    .map((row) => row.name)
    .filter(isRoleName);

  const { data: rolePermissionRows } = await supabase
    .from("role_permissions")
    .select("permission_id")
    .in("role_id", roleIds);

  const permissionIds = Array.from(
    new Set((rolePermissionRows ?? []).map((row) => row.permission_id)),
  );

  let permissions: PermissionCode[] = [];

  if (permissionIds.length > 0) {
    const { data: permissionRows } = await supabase
      .from("permissions")
      .select("code")
      .in("id", permissionIds);

    permissions = (permissionRows ?? [])
      .map((row) => row.code)
      .filter(isPermissionCode);
  }

  let supermarketIds: string[] = [];

  if (roles.includes("supermarket_manager")) {
    const { data: scopeRows } = await supabase
      .from("supermarket_managers")
      .select("supermarket_id")
      .eq("user_id", user.id);

    supermarketIds = (scopeRows ?? []).map((row) => row.supermarket_id);
  }

  return {
    ...base,
    roles,
    permissions,
    supermarketIds,
    isSuperAdmin: roles.includes("super_admin"),
  };
}

/**
 * Cached per request. Creates the request-scoped Supabase server client and
 * loads the current user. Returns { configured: false } when the public
 * Supabase environment values are missing.
 */
export const getAuthContext = cache(async (): Promise<AuthContext> => {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, user: null };

  return { configured: true, user: await loadAuthUser(supabase) };
});

export function userHasPermission(
  user: AuthUser | null,
  permission: PermissionCode,
): boolean {
  return Boolean(
    user && user.isActive && hasPermission(user.permissions, permission),
  );
}
