import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ADMIN_NAV_PERMISSIONS,
  PERMISSION_CODES,
  ROLE_NAMES,
  ROLE_PERMISSIONS,
  canAccessAdminNav,
  hasAnyPermission,
  hasPermission,
  isPermissionCode,
  isRoleName,
  isStaffRole,
  isStaffUser,
} from "./permissions";

test("roles and permissions constants are valid", () => {
  assert.equal(ROLE_NAMES.length, 6);
  assert.equal(PERMISSION_CODES.length, 11);
  assert.ok(isRoleName("super_admin"));
  assert.ok(isRoleName("customer"));
  assert.equal(isRoleName("owner"), false);
  assert.ok(isPermissionCode("imports.manage"));
  assert.equal(isPermissionCode("root"), false);
});

test("role permission map: customer has none, admin has all, manager is scoped", () => {
  assert.deepEqual(ROLE_PERMISSIONS.customer, []);
  assert.deepEqual([...ROLE_PERMISSIONS.admin].sort(), [...PERMISSION_CODES].sort());
  assert.deepEqual([...ROLE_PERMISSIONS.super_admin].sort(), [...PERMISSION_CODES].sort());
  assert.equal(hasPermission(ROLE_PERMISSIONS.supermarket_manager, "products.manage"), true);
  assert.equal(hasPermission(ROLE_PERMISSIONS.supermarket_manager, "imports.manage"), false);
  assert.equal(hasPermission(ROLE_PERMISSIONS.supermarket_manager, "users.manage"), false);
  assert.equal(hasPermission(ROLE_PERMISSIONS.content_editor, "flyers.manage"), true);
  assert.equal(hasPermission(ROLE_PERMISSIONS.content_editor, "prices.manage"), false);
  assert.equal(hasPermission(ROLE_PERMISSIONS.data_analyst, "reports.read"), true);
  assert.equal(hasPermission(ROLE_PERMISSIONS.data_analyst, "products.manage"), false);
});

test("permission checks are exact and do not match partial names", () => {
  assert.equal(hasPermission(["imports.manage"], "imports.manage"), true);
  assert.equal(hasPermission(["imports"], "imports.manage"), false);
  assert.equal(hasPermission([], "imports.manage"), false);
  assert.equal(hasAnyPermission(["reports.read"], ["imports.manage", "reports.read"]), true);
  assert.equal(hasAnyPermission(["reports.read"], ["imports.manage"]), false);
});

test("staff checks and admin nav permissions", () => {
  assert.equal(isStaffRole("customer"), false);
  assert.equal(isStaffRole("content_editor"), true);
  assert.equal(isStaffUser([], []), false);
  assert.equal(isStaffUser(["customer"], []), false);
  assert.equal(isStaffUser([], ["reports.read"]), true);
  assert.equal(isStaffUser(["data_analyst"], []), true);

  assert.equal(canAccessAdminNav([], "overview"), true);
  assert.equal(canAccessAdminNav([], "users"), false);
  assert.equal(canAccessAdminNav(["imports.manage"], "imports"), true);
  assert.equal(canAccessAdminNav(["imports.manage"], "users"), false);
  assert.equal(ADMIN_NAV_PERMISSIONS.imports, "imports.manage");
});
