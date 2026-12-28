/**
 * Static security contract checks for Part 13.
 * Runs without a server or Supabase. Checks the SQL migrations and source
 * files for the required protections. It is a static check, not a runtime
 * authorization test (no hosted Supabase is linked yet).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const MIGRATIONS = join(ROOT, "supabase", "migrations");
const SRC = join(ROOT, "src");

function read(path: string): string {
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

const migrationFiles = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
const migrationSql = migrationFiles.map((file) => read(join(MIGRATIONS, file))).join("\n");
const sourceFiles = walk(SRC);
const source = sourceFiles.map((f) => ({ path: f, text: read(f) }));
const createTables = [...migrationSql.matchAll(/create table (?:if not exists )?public\.([a-z_]+)/g)].map((m) => m[1]);
const uniqueTables = [...new Set(createTables)];

test("sql: every public table has row level security enabled", () => {
  assert.ok(uniqueTables.length >= 25);
  const splits = migrationSql.split(/create table (?:if not exists )?public\./).slice(1);
  for (const table of uniqueTables) {
    const hasPolicyTableSql =
      new RegExp(`alter table public\\.${table} enable row level security`, "i").test(migrationSql) ||
      new RegExp(`alter table public\\.${table}\\s+enable row level security`, "i").test(migrationSql);
    const section = splits.find((chunk) => chunk.startsWith(`${table} (`) || chunk.startsWith(`${table}(`));
    const sectionHasRls = section ? /enable row level security/i.test(section) : false;
    assert.ok(hasPolicyTableSql || sectionHasRls, `${table} must enable RLS`);
  }
});

test("sql: new ingestion table has RLS, permission policy, and grants", () => {
  const sql = read(join(MIGRATIONS, "0015_data_ingestion.sql"));
  assert.ok(/create table if not exists public\.data_import_job_rows/i.test(sql));
  assert.ok(/alter table public\.data_import_job_rows enable row level security/i.test(sql));
  assert.ok(/private\.current_user_has_permission\('imports\.manage'\)/.test(sql));
  assert.ok(/revoke all on table public\.data_import_job_rows from anon, authenticated/i.test(sql));
  assert.ok(/grant select, insert, update, delete on table public\.data_import_job_rows to authenticated/i.test(sql));
  assert.ok(/source_payload/.test(sql));
});

test("sql: admin RPCs and guard triggers exist from RBAC migrations", () => {
  assert.ok(/function public\.admin_set_user_roles/.test(migrationSql));
  assert.ok(/function public\.admin_set_manager_supermarkets/.test(migrationSql));
  assert.ok(/last Super Admin/i.test(migrationSql));
  assert.ok(/own active status/i.test(migrationSql));
  assert.ok(/function private\.current_user_has_permission/.test(migrationSql));
  assert.ok(/actor_user_id/.test(migrationSql));
});

test("api: every admin route requires a session or installs a permission guard", () => {
  const adminRoutes = sourceFiles.filter((f) => f.includes("api\\admin") || f.includes("api/admin"));
  const routeFiles = adminRoutes.filter((f) => /route\.ts$/.test(f));
  assert.ok(routeFiles.length >= 30);
  for (const file of routeFiles) {
    const text = read(file);
    const guarded =
      /requireApiPermission\(/.test(text) ||
      /authenticateApi\(/.test(text) ||
      /requirePermissionPage\(/.test(text);
    assert.ok(guarded, `${file} must guard access`);
    // State-changing admin routes must also check same-origin.
    if (/export async function (POST|PATCH|PUT|DELETE)/.test(text)) {
      assert.ok(/requireSameOrigin\(/.test(text), `${file} must check request origin`);
    }
  }
});

test("api: admin imports routes verify permission, origin, and same-origin for writes", () => {
  const files = [
    "src/app/api/admin/imports/preview/route.ts",
    "src/app/api/admin/imports/execute/route.ts",
    "src/app/api/admin/imports/retry/route.ts",
  ];
  for (const file of files) {
    const text = read(join(ROOT, file));
    assert.ok(/requireApiPermission\("imports\.manage"\)/.test(text), `${file} permission`);
    assert.ok(/requireSameOrigin\(request\)/.test(text), `${file} origin`);
    assert.ok(/from\("data_sources"\)/.test(text), `${file} source lookup`);
  }
});

test("secrets: no service-role key is exposed to client code", () => {
  for (const { path, text } of source) {
    if (path.endsWith(".tsx") && /^"use client";|^'use client';/m.test(text)) {
      assert.equal(/SUPABASE_SERVICE_ROLE_KEY/.test(text), false, `${path} reads service role key in client code`);
      assert.equal(/lib\/supabase\/admin/.test(text), false, `${path} imports admin client in client code`);
    }
    assert.equal(/NEXT_PUBLIC_[A-Z_]*SERVICE_ROLE/.test(text), false, `${path} exposes service role via NEXT_PUBLIC`);
  }
  const adminClient = read(join(SRC, "lib", "supabase", "admin.ts"));
  assert.ok(/typeof window !== "undefined"/.test(adminClient));
  assert.ok(/createSupabaseAdminClient is server-only/.test(adminClient));
});

test("xss: dangerouslySetInnerHTML is used only for escaped JSON-LD", () => {
  const hits = source.filter(({ text }) => /dangerouslySetInnerHTML/.test(text));
  for (const { path, text } of hits) {
    assert.ok(/application\/ld\+json/.test(text), `${path} uses dangerouslySetInnerHTML outside JSON-LD`);
    assert.ok(/replace\(\/<\/g, "\\\\u003c"\)/.test(text), `${path} must escape < in JSON-LD`);
  }
  assert.ok(hits.length >= 1, "expected the JSON-LD component");
});

test("validation: write routes that read a body validate input", () => {
  const writeRoutes = sourceFiles.filter(
    (f) => /api[\\/](admin|auth|optimize)[\\/]/.test(f) && /route\.ts$/.test(f),
  );
  let checked = 0;
  for (const file of writeRoutes) {
    const text = read(file);
    if (!/export async function (POST|PATCH|PUT)/.test(text)) continue;
    const readsBody = /readJsonBody\(|request\.json\(\)|formData\(\)/.test(text);
    if (!readsBody) continue; // for example logout: no body input
    checked += 1;
    assert.ok(
      /safeParse\(/.test(text) || /parseImportRequest\(/.test(text),
      `${file} must validate input`,
    );
  }
  assert.ok(checked >= 35, `expected many body-reading write routes, checked ${checked}`);
});

test("security headers and auth cookie flags are configured", () => {
  const config = read(join(ROOT, "next.config.ts"));
  assert.ok(/X-Content-Type-Options/.test(config));
  assert.ok(/X-Frame-Options/.test(config));
  assert.ok(/Referrer-Policy/.test(config));
  assert.ok(/Permissions-Policy/.test(config));
  const cookieConfig = read(join(SRC, "lib", "supabase", "config.ts"));
  assert.ok(/httpOnly/.test(cookieConfig));
  assert.ok(/sameSite/.test(cookieConfig));
  assert.ok(/secure/.test(cookieConfig));
});

test("rate limiting exists on registration and returns 429", () => {
  const register = read(join(SRC, "app", "api", "auth", "register", "route.ts"));
  assert.ok(/rate_limited|429/.test(register));
});
