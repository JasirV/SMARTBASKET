import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { AuthUser } from "./server";

type Db = SupabaseClient<Database>;

/** True when the user is a supermarket manager without an admin role. */
export function isScopedManager(user: AuthUser): boolean {
  return (
    user.roles.includes("supermarket_manager") &&
    !user.roles.includes("admin") &&
    !user.roles.includes("super_admin")
  );
}

/**
 * Returns the store map IDs the user may access.
 * Null means no scope limit (admin or super admin).
 */
export async function allowedStoreMapIds(
  supabase: Db,
  user: AuthUser,
): Promise<string[] | null> {
  if (!isScopedManager(user)) return null;
  if (user.supermarketIds.length === 0) return [];

  const { data: branches } = await supabase
    .from("branches")
    .select("id")
    .in("supermarket_id", user.supermarketIds);
  const branchIds = (branches ?? []).map((branch) => branch.id);
  if (branchIds.length === 0) return [];

  const { data: maps } = await supabase
    .from("store_maps")
    .select("id")
    .in("branch_id", branchIds);
  return (maps ?? []).map((map) => map.id);
}

export type StoreAccessResult =
  | { ok: true }
  | { ok: false; status: 403 | 404; message: string };

/** Checks that a manager can access a store map through supermarket scope. */
export async function checkStoreMapAccess(
  supabase: Db,
  user: AuthUser,
  storeMapId: string,
): Promise<StoreAccessResult> {
  if (!isScopedManager(user)) return { ok: true };

  const { data: storeMap } = await supabase
    .from("store_maps")
    .select("branch_id")
    .eq("id", storeMapId)
    .maybeSingle();
  if (!storeMap) {
    return { ok: false, status: 404, message: "Store map not found." };
  }

  const { data: branch } = await supabase
    .from("branches")
    .select("supermarket_id")
    .eq("id", storeMap.branch_id)
    .maybeSingle();
  if (!branch || !user.supermarketIds.includes(branch.supermarket_id)) {
    return {
      ok: false,
      status: 403,
      message: "You do not have access to this store map.",
    };
  }
  return { ok: true };
}

/** Returns the store map ID for a section, or null when it is missing. */
export async function sectionMapId(
  supabase: Db,
  sectionId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from("store_sections")
    .select("store_map_id")
    .eq("id", sectionId)
    .maybeSingle();
  return data?.store_map_id ?? null;
}
