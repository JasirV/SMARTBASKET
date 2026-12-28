# Security model - authentication and access control

This document describes Part 3 of SmartBasket UAE: Supabase Auth sign-in, role-based access control (RBAC), row-level security (RLS) for staff, and audit logging.

The database is the source of truth for roles, permissions, and supermarket scope. The front end only hides or shows controls. Every protected page, API route, and database write checks access on the server.

## Roles

Guest means a visitor without a session. A guest has the database role `anon` and no role row.

| User type | Database role | Permissions |
| --- | --- | --- |
| Guest | `anon` (no role row) | None. Public reads only. |
| Registered user | `customer` | None. Reads public data and own profile. |
| Supermarket Manager | `supermarket_manager` | `supermarkets.manage`, `products.manage`, `prices.manage`, `offers.manage`, `stores.manage` |
| Content Editor | `content_editor` | `products.manage`, `offers.manage`, `flyers.manage` |
| Data Analyst | `data_analyst` | `reports.read` |
| Admin | `admin` | All 11 permissions |
| Super Admin | `super_admin` | All 11 permissions, plus system role and Super Admin management |

The 11 permissions are: `supermarkets.manage`, `products.manage`, `prices.manage`, `offers.manage`, `flyers.manage`, `stores.manage`, `imports.manage`, `users.manage`, `roles.manage`, `audit.read`, `reports.read`. Admins can create custom roles with permissions they already hold.

Migration `0010_rbac_and_scope.sql` defines these roles, permissions, and the base role map. Migration `0009_reference_roles.sql` holds the original base rows and is remapped by `0010`.

## What each role can do

| Role | Scope |
| --- | --- |
| Guest | Homepage, search, public offers, flyers, prices, supermarket and branch data, public store maps. Temporary cart in browser local storage. |
| Registered user | Guest access, plus own profile and own role read. No staff write. |
| Supermarket Manager | Only assigned supermarkets (`supermarket_managers`): update supermarket and branch rows; manage prices, offers, store maps and navigation; add products; update or delete a product only when it is linked to an assigned supermarket by a price or an offer. No supermarket insert or delete. No flyers, categories, global product delete, imports, users, roles, audit, reports. |
| Content Editor | Create, update, and delete flyers and flyer pages; create, update, and delete products and categories; create, update, and delete offers and offers content. No prices, supermarkets, branches, stores, users, roles, imports, audit, reports. |
| Data Analyst | Read `comparison_statistics` and public catalog and offers. No writes. |
| Admin | Manage supermarkets, branches, categories, products, prices, offers, flyers, stores, imports, users, and custom roles within the permissions held. Cannot assign `super_admin`. Cannot change a Super Admin user, own roles, or own active status. Cannot edit system role permissions or system role names. |
| Super Admin | Full access. Can manage system roles, assign `super_admin`, and change other Super Admins. Still cannot change own roles or deactivate self, and cannot remove the last active Super Admin. |

Guests keep all public pages without a login. Public read policies on catalog, offers, flyers, prices, and store maps stay in place.

## Authentication flow

- Supabase Auth with `@supabase/ssr`. The server client in `src/lib/supabase/server.ts` stores the session in cookies.
- Cookie options in `src/lib/supabase/config.ts`: `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`. Browser JavaScript cannot read the session cookies.
- The browser calls server API routes only: `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`. `GET /api/auth/callback` exchanges the email confirmation code.
- `POST /api/auth/login` checks the password with Supabase Auth, loads roles and permissions from the database, and signs out inactive accounts. With admin intent (`admin: true`), it signs out any account without a staff role or permission and returns 403.
- The login redirect comes from the database roles. The client cannot pick its role or redirect target.
- `POST /api/auth/register` never reads a role from metadata or the body. Trigger `private.handle_new_user()` creates the profile and assigns the `customer` role. Sign-up metadata `role`, `roles`, or `is_admin` is ignored.
- `loadAuthUser()` in `src/lib/auth/server.ts` calls `supabase.auth.getUser()` to validate the token with Supabase Auth. It does not trust the cookie contents or `getSession()` alone. It then reads `profiles`, `user_roles`, `roles`, `role_permissions`, `permissions`, and `supermarket_managers` through the caller's RLS.
- An inactive profile (`profiles.is_active = false`) gets no roles, no permissions, and no supermarket scope.
- `src/proxy.ts` runs locale routing, then refreshes the session cookies with `getUser()`. API routes do their own session check.
- Logout is `POST /api/auth/logout`. It clears the session cookies and writes an audit row.

## Server-side checks

| Layer | Where | What it does |
| --- | --- | --- |
| Database RLS and grants | `0010` to `0012` | Primary control. Every staff write, staff read, and RPC call is limited by the caller's roles, permissions, and supermarket scope. The service role is never used for user actions. |
| API guard | `src/lib/auth/api.ts` | `authenticateApi()` requires an active session. `requireApiPermission(code)` requires a staff user with the database permission. Returns 401 when signed out, 403 when forbidden, 503 when Supabase is not configured. |
| Page guard | `requirePermissionPage()` | Redirects unauthenticated or inactive users to `/<locale>/admin/login`. Redirects staff without the page permission to `/<locale>/admin`. |
| Layout shell | `src/app/[locale]/admin/(protected)/layout.tsx` | Loads `getAuthContext()` on the server, shows an access-denied screen to non-staff, and passes only permitted nav items to the client. |
| Controls | `src/features/admin/` | Disable or hide actions, and filter lists to the user's scope. This is usability only, not security. |

The browser client (`src/lib/supabase/client.ts`) cannot read the HttpOnly session, so browser code cannot make authenticated requests directly. It must use the API routes.

## Protected API routes

All admin routes require an active staff session with the listed permission. Input is validated with Zod. Responses use `Cache-Control: no-store`.

| Route | Method | Requires |
| --- | --- | --- |
| `/api/auth/me` | GET | Signed-in session. Returns current user, roles, permissions, scope |
| `/api/auth/login` | POST | Same-origin check |
| `/api/auth/register` | POST | Same-origin check |
| `/api/auth/logout` | POST | Same-origin check |
| `/api/auth/callback` | GET | Valid one-time code |
| `/api/admin/users` | GET | `users.manage` |
| `/api/admin/users/[id]` | PATCH | `users.manage`. Active status goes through `admin_set_user_active` |
| `/api/admin/users/[id]/roles` | PUT | `roles.manage`. Goes through `admin_set_user_roles` |
| `/api/admin/users/[id]/supermarkets` | PUT | `users.manage`. Goes through `admin_set_manager_supermarkets` |
| `/api/admin/reports` | GET | `reports.read`. Reads `comparison_statistics` |
| `/api/admin/imports` | GET | `imports.manage`. Reads `data_sources` and recent jobs |
| `/api/admin/imports/preview` | POST | `imports.manage`. Same-origin. Parses a file/CSV and returns a preview without saving |
| `/api/admin/imports/execute` | POST | `imports.manage`. Same-origin. Saves rows through the session client (RLS) and records job rows |
| `/api/admin/imports/retry` | POST | `imports.manage`. Same-origin. Re-runs a stored payload as a new job |
| `/api/admin/audit` | GET | `audit.read`. Reads `audit_logs` |

Protected pages under `/[locale]/admin/` (not under `/admin/login`): overview, `users`, `reports`, `imports`, and `audit`.

## Database protections

### RLS and grants

- RLS is enabled on all public tables. `anon` and `authenticated` have explicit grants per table. `service_role` bypasses RLS and is used only in server-only code.
- Policies call `private.current_user_has_permission(code)`. It is true only when the auth user is active and holds the permission through an assigned role.
- Supermarket scope comes from `private.current_user_has_supermarket(id)`. A manager sees only supermarkets, branches, prices, offers, store maps, and navigation in the assigned supermarket list.
- Product update and delete for managers also check that the product is linked to an assigned supermarket through `product_prices` or `offers`. Managers can insert products. Only global product editors (Content Editor, Admin, Super Admin) can delete products.
- Flyers and flyer pages need `flyers.manage`. Imports and `data_sources` writes need `imports.manage`. Store maps, sections, locations, nodes, and edges need `stores.manage` plus supermarket scope. Supermarket and branch changes need `supermarkets.manage` plus scope.
- `permissions` is read-only for signed-in users. Writes are revoked.
- `guest_carts` and `cart_items` have no grants or policies for `anon` and `authenticated`. Only the server with the service-role key can read or write them.
- `comparison_statistics` is a `security_invoker` view over active products and active supermarkets. Select is granted to `authenticated` and `service_role`. The view WHERE clause keeps rows only when `private.current_user_has_permission('reports.read')` is true, or when `auth.uid()` is null (service role and direct SQL). Customer, manager, and editor sessions get 0 rows. Data Analyst, Admin, and Super Admin read the rows.

### RPCs

Three `security definer` functions are the only supported way to change roles, supermarket scope, and active status:

- `public.admin_set_user_roles(uuid, uuid[])`
- `public.admin_set_manager_supermarkets(uuid, uuid[])`
- `public.admin_set_user_active(uuid, boolean)`

Each sets `search_path = ''`, revokes execute from `public` and `anon`, and grants execute to `authenticated` and `service_role`. The function body repeats the permission checks and guard rules, so execute rights alone do not bypass them. `service_role` calls are trusted server maintenance.

### Guard triggers

Triggers run even when a caller bypasses the API and calls the database directly with a user token:

- `private.guard_user_roles`: needs `roles.manage`. Blocks changing own roles. Only Super Admin can assign `super_admin` or change a Super Admin user. Requested roles and the target user must have permissions within the actor's permissions. Protects the last active Super Admin.
- `private.guard_roles`: needs `roles.manage`. Only Super Admin can edit or delete a system role or rename one. Non-super admins always get `is_system = false` on insert. System roles cannot be deleted. Only Super Admin can insert or delete permissions.
- `private.guard_role_permissions`: needs `roles.manage`. System role permissions are editable only by Super Admin. Non-super admins can grant only permissions they hold and can change only roles whose permissions are within their own. On delete cascade from a role delete, the trigger allows the cleanup.
- `private.guard_supermarket_managers`: needs `users.manage`. `assigned_by` and `assigned_at` are set on the server from `auth.uid()` and `now()`.
- Direct row updates that RLS hides change zero rows. Direct writes that pass RLS still hit the guard triggers.

### Other database controls

- `audit_logs` and `price_history` are append-only. Triggers reject `UPDATE` and `DELETE`.
- `audit_row_change` logs inserts, updates, and deletes on 23 tables, including `supermarket_managers`, `user_roles`, and `role_permissions`. The actor comes from `auth.uid()`. Composite keys use `user_id:role_id`, `user_id:supermarket_id`, and `role_id:permission_id`.
- `profiles.is_active` cannot be changed by authenticated users directly. It changes only through `admin_set_user_active`.
- `user_roles.assigned_by`, `user_roles.assigned_at`, and `supermarket_managers.assigned_by` are set by triggers, not by client input.

## Audit log

- Row changes are logged by the `audit_row_change` trigger from `auth.uid()`. The app user does not need insert rights.
- Auth and important admin events are logged by `writeAuditLog()` in `src/lib/auth/audit.ts` with the server-only service-role client: `auth.login`, `auth.login_failed`, `auth.admin_login`, `auth.admin_login_failed`, `auth.admin_login_denied`, `auth.register`, `auth.logout`, `admin.user_roles_updated`, `admin.user_active_updated`, and `admin.user_supermarkets_updated`.
- The audit log stores actor id, actor type (`user`, `system`, `service`), action, table, record key, and old/new row data. Never put passwords or tokens in it.
- The audit log is read with `audit.read` (Admin and Super Admin).

## CSRF and request checks

- State-changing API routes (`login`, `register`, `logout`, and admin mutations) call `requireSameOrigin()`. It rejects a request when `Origin` is present and does not match the request host or `NEXT_PUBLIC_SITE_URL`. It also rejects `Sec-Fetch-Site` values other than `same-origin` or `none`.
- Auth cookies use `SameSite=Lax`, which limits cross-site sending on state-changing requests.
- API bodies are JSON and validated with Zod. Unknown fields are ignored.
- `safeRedirectPath()` accepts only same-site paths that start with one `/` and have no `//` or backslash.
- Admin API routes map database errors through `dbErrorToResponse()`. Raw Postgres messages are not returned to clients.
- `POST /api/auth/login` is limited to 10 attempts per 5 minutes per client IP. `POST /api/auth/register` is limited to 10 per 10 minutes per client IP. Over the limit returns `429` with `Retry-After`. The limiter is in memory and works per server instance; add proxy or host rate limits for multi-instance deployments.
- Floor-plan uploads accept PNG, JPEG, and WebP only (5 MB max). SVG is rejected. The route requires `stores.manage` and supermarket scope. The storage bucket policy also checks `stores.manage`, but not supermarket scope; direct Storage API uploads bypass the route scope check (follow-up).
- Security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`. `X-Powered-By` is disabled. No Content-Security-Policy is set yet.
- The shared cart link (`/cart?share=`) is decoded with strict field checks: quantities are clamped to 1..999, prices must be finite and bounded, strings are trimmed and capped, and the list is capped at 100 lines.

## Setup for hosted Supabase

1. In Supabase Auth settings, set the Site URL to the app URL and add `<app-url>/api/auth/callback` to the Redirect URLs. Enable email confirmation.
2. Deploy migrations `0001` to `0012`: `npm run db:push`.
3. Sign up as a normal user in the app. The trigger assigns `customer`.
4. In the SQL editor, assign the first Super Admin:
   ```sql
   insert into public.user_roles (user_id, role_id)
   select u.id, r.id
   from auth.users u
   join public.roles r on r.name = 'super_admin'
   where u.email = 'you@example.com'
   on conflict do nothing;
   ```
   Never assign staff roles from the browser or from sign-up metadata.
5. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` or the host environment. Keep the service-role key server-only.
6. For a Supermarket Manager, assign the `supermarket_manager` role and scope with the admin users page or `admin_set_manager_supermarkets`.

## What was verified, and limits

Verified locally:

- PGlite (PostgreSQL 17 WASM) test matrix: all 12 migrations and the seed run, then 188 checks pass. The checks cover every user type, cross-supermarket access, IDOR attempts, privilege escalation, direct table writes, RPC permission checks, report view access, audit rows, append-only tables, and the last Super Admin rule.
- `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass.
- Production server without Supabase values: `/en/admin` and `/en/admin/users` return 307 to `/en/admin/login`; `/api/auth/me` and admin APIs return 503; `POST /api/auth/logout` returns 200; public pages return 200.

Not verified:

- No live Supabase project was linked. Login, sign-up, email confirmation, cookie flags, and RLS with real JWT tokens were not run end to end.
- The admin UI was not reviewed in a browser.
- The login/register rate limit is in memory per instance. There is no account lockout. Put a proxy or host rate limit in front for multi-instance production.
- `server-only` is not installed. The service-role client checks `typeof window` instead. Add the `server-only` package for build-time protection.
- `auth.admin.listUsers` in `/api/admin/users` needs the service-role key. Without it, the user list shows profiles without email addresses.
- The guard triggers are defense in depth. Direct SQL by the `service_role` or the database owner bypasses RLS and `auth.uid()` is null for them, so keep the service-role key on the server only.
- Public RLS policies on catalog tables are readable by guests. Do not put private data in public-read tables.
