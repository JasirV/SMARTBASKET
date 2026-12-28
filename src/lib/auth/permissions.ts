/**
 * Role and permission definitions shared by server guards and UI.
 *
 * The database is the source of truth for what a signed-in user can do.
 * Server code loads the user's roles and permissions from the database on
 * each request. These constants only give names, types, and the base role map
 * that migration 0010_rbac_and_scope.sql also creates.
 */

export const ROLE_NAMES = [
  "customer",
  "supermarket_manager",
  "content_editor",
  "data_analyst",
  "admin",
  "super_admin",
] as const;

export type RoleName = (typeof ROLE_NAMES)[number];

export const PERMISSION_CODES = [
  "supermarkets.manage",
  "products.manage",
  "prices.manage",
  "offers.manage",
  "flyers.manage",
  "stores.manage",
  "imports.manage",
  "users.manage",
  "roles.manage",
  "audit.read",
  "reports.read",
] as const;

export type PermissionCode = (typeof PERMISSION_CODES)[number];

/** Base role to permission map. Must match supabase/migrations/0010_rbac_and_scope.sql. */
export const ROLE_PERMISSIONS: Record<RoleName, readonly PermissionCode[]> = {
  customer: [],
  supermarket_manager: [
    "supermarkets.manage",
    "products.manage",
    "prices.manage",
    "offers.manage",
    "stores.manage",
  ],
  content_editor: ["products.manage", "offers.manage", "flyers.manage"],
  data_analyst: ["reports.read"],
  admin: [...PERMISSION_CODES],
  super_admin: [...PERMISSION_CODES],
};

export const STAFF_PERMISSIONS: readonly PermissionCode[] = PERMISSION_CODES;

export function isRoleName(value: string): value is RoleName {
  return (ROLE_NAMES as readonly string[]).includes(value);
}

export function isPermissionCode(value: string): value is PermissionCode {
  return (PERMISSION_CODES as readonly string[]).includes(value);
}

export function isStaffRole(role: RoleName): boolean {
  return role !== "customer";
}

/** True when the user holds at least one staff permission or staff role. */
export function isStaffUser(
  roles: readonly RoleName[],
  permissions: readonly PermissionCode[],
): boolean {
  return permissions.length > 0 || roles.some(isStaffRole);
}

export function hasPermission(
  permissions: readonly string[],
  permission: PermissionCode,
): boolean {
  return permissions.includes(permission);
}

export function hasAnyPermission(
  permissions: readonly string[],
  required: readonly PermissionCode[],
): boolean {
  return required.some((permission) => hasPermission(permissions, permission));
}

/** Admin navigation entries and the permission each one needs. */
export const ADMIN_NAV_PERMISSIONS = {
  overview: null,
  users: "users.manage",
  reports: "reports.read",
  imports: "imports.manage",
  audit: "audit.read",
  supermarkets: "supermarkets.manage",
  branches: "supermarkets.manage",
  categories: "products.manage",
  products: "products.manage",
  flyers: "flyers.manage",
  offers: "offers.manage",
  price_history: "reports.read",
  indoor_maps: "stores.manage",
  roles: "roles.manage",
  permissions: "roles.manage",
  seo: "users.manage",
  settings: "users.manage",
} as const satisfies Record<string, PermissionCode | null>;

export type AdminNavKey = keyof typeof ADMIN_NAV_PERMISSIONS;

export function canAccessAdminNav(
  permissions: readonly PermissionCode[],
  key: AdminNavKey,
): boolean {
  const required = ADMIN_NAV_PERMISSIONS[key];
  return required === null ? true : hasPermission(permissions, required);
}
