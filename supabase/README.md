# SmartBasket UAE - Supabase database

This folder holds the PostgreSQL schema for SmartBasket UAE. All schema changes
live in SQL migrations. Do not make changes only in the Supabase Dashboard.

```
supabase/
  migrations/
    0001_identity_and_access.sql   private helpers, profiles, roles, permissions, role_permissions, user_roles
    0002_catalog.sql               supermarkets, branches, categories, products, data_sources
    0003_data_imports.sql          data_import_jobs
    0004_pricing.sql               product_prices, price_history (+ history trigger)
    0005_flyers_and_offers.sql     flyers, flyer_pages, offers, active_offers view
    0006_guest_carts.sql           guest_carts, cart_items
    0007_store_navigation.sql      store_maps, store_sections, product_locations, navigation_nodes, navigation_edges
    0008_audit_logs.sql            audit_logs + audit triggers
    0009_reference_roles.sql       original base roles, permissions, role_permissions
    0010_rbac_and_scope.sql        6 roles, 11 permissions, supermarket_managers, RPCs, guard triggers
    0011_rbac_catalog_policies.sql granular staff RLS for catalog, pricing, flyers, offers, stores, imports
    0012_rbac_admin_policies.sql   RBAC table policies, supermarket_managers policies, comparison_statistics view
    0013_catalog_search.sql        catalog search RPC and filter options RPC
    0014_indoor_navigation.sql     store_maps.floor_plan_url, store-floor-plans storage bucket and policies
  seed.sql                         demonstration data only (local development)
```

The schema has 25 public tables and 2 public views (`active_offers`,
`comparison_statistics`).

See `docs/DATABASE.md` for the relationship map, table columns, and rules.
See `docs/SECURITY.md` for the authentication and access control model.

## Apply the schema

The Supabase CLI runs with `npx --yes supabase`. Docker is needed for the local
stack (`supabase start`).

| Step | Command | Notes |
| --- | --- | --- |
| Log in | `npx --yes supabase login` | Needed once for hosted projects |
| Link a project | `npx --yes supabase link --project-ref <ref>` | `<ref>` is in the project URL |
| Start local stack | `npx --yes supabase start` | Runs local PostgreSQL, Auth, and API in Docker |
| Reset local DB | `npm run db:reset` | Runs all migrations, then `seed.sql` |
| Push to linked DB | `npm run db:push` | Runs pending migrations only. Does not run the seed |
| Regenerate types | `npm run db:types` | Writes `src/types/database.ts` from the local DB |

The SQL was validated with PGlite (PostgreSQL 17 WASM): all 12 migrations and
the seed ran twice with no errors, then 188 checks passed on roles, permissions,
supermarket scope, RLS, RPCs, guard triggers, the audit log, and the report
view. It has not been pushed to a hosted Supabase project yet.

### First-time hosted setup

1. Create a Supabase project.
2. Copy the project URL, anon key, and service-role key into `.env.local`
   (see `.env.example`). Never commit `.env.local`. Never prefix the
   service-role key with `NEXT_PUBLIC_`.
3. In Supabase Auth settings, set the Site URL to the app URL and add
   `<app-url>/api/auth/callback` to the Redirect URLs. Enable email confirmation.
4. Run `npx --yes supabase link --project-ref <ref>`.
5. Run `npm run db:push`. This applies `0001` to `0014`.
6. Sign up as a normal user in the app. The database trigger assigns the
   `customer` role.
7. Make the first Super Admin in the SQL editor:
   ```sql
   insert into public.user_roles (user_id, role_id)
   select u.id, r.id
   from auth.users u
   join public.roles r on r.name = 'super_admin'
   where u.email = 'you@example.com'
   on conflict do nothing;
   ```
   Never assign staff roles from the browser or from sign-up metadata.

## Seed data

`seed.sql` contains only clearly marked demonstration data:

- Supermarkets are named **Demo Fresh Market** and **Demo Value Grocers**.
- All prices and offers have `price_verified_at = null` and point to the
  `demo-seed` data source. They are **not** live prices.
- Offers show the active rule: two active offers, one expired offer, one offer in
  a draft flyer, and one paused offer (`is_active = false`).
- The seed is safe to re-run. It truncates the demo tables first, then inserts
  rows with fixed UUIDs. It keeps roles, permissions, and user profiles. It
  clears `supermarket_managers` through the supermarket cascade.
- The seed does not run on `supabase db push`. Run it only on local or demo
  databases with `npm run db:reset` or `psql -f supabase/seed.sql`.

## Access model (RLS)

RLS is enabled on all 25 tables. Grants are explicit per table: `anon` and
`authenticated` are revoked first, then given only the needed privileges.
`service_role` gets full access and bypasses RLS.

| Area | `anon` / public | Signed-in user | Staff (by permission) |
| --- | --- | --- | --- |
| Supermarkets, branches, categories, products | Read active rows | Same | `supermarkets.manage` scoped for supermarkets and branches; `products.manage` for products and categories; supermarket scope for manager branches |
| Product prices, price history | Read | Read | `prices.manage` with supermarket scope; history is read-only for everyone |
| Flyers, flyer pages | Read published, non-expired flyers | Same | `flyers.manage` full access |
| Offers | Read offers active now only | Same | `offers.manage` with supermarket scope for managers; global for editors and admins |
| `active_offers` view | Active offers only | Same | Same (view repeats the active filter) |
| Store maps, sections, locations, navigation | Read maps in active branches of active supermarkets | Same | `stores.manage` with supermarket scope |
| Profiles | No access | Read/update own profile (not `is_active`) | `users.manage` reads all and updates names; `is_active` uses `admin_set_user_active` |
| Roles, permissions, role_permissions | No access | Read | `roles.manage` manages; permission writes are Super Admin only |
| User roles | No access | Read own assignments | `roles.manage` manages; changes use `admin_set_user_roles` or guards |
| `supermarket_managers` | No access | Read own assignments | `users.manage` reads all and manages; changes use `admin_set_manager_supermarkets` |
| `comparison_statistics` view | No access | 0 rows | Rows only with `reports.read` (Data Analyst, Admin, Super Admin) |
| Data sources, data import jobs | No access | No access | `imports.manage` full access |
| Guest carts, cart items | Denied (no policies) | Denied (no policies) | Server API only, with the service-role client |
| Audit logs | No access | No access | Read with `audit.read`; append-only |

### Roles and permissions

Migration `0010_rbac_and_scope.sql` defines 6 roles and 11 permissions:

| Role | Permissions |
| --- | --- |
| `customer` | None (signed-in shopper) |
| `supermarket_manager` | `supermarkets.manage`, `products.manage`, `prices.manage`, `offers.manage`, `stores.manage` |
| `content_editor` | `products.manage`, `offers.manage`, `flyers.manage` |
| `data_analyst` | `reports.read` |
| `admin` | All 11 permissions |
| `super_admin` | All 11 permissions, plus system role and Super Admin management |

Guests have no role row and use only the `anon` grants. The old roles
`catalog_manager` and `data_importer` and permissions `catalog.write` and
`imports.write` are removed by `0010`.

Permission checks run through `private.current_user_has_permission(code)`. It
returns true only when the auth user is active (`profiles.is_active`) and holds
the permission through an assigned role. The helper is `security definer` in the
`private` schema, which is not exposed to the API.

Supermarket scope comes from `private.current_user_has_supermarket(id)` and the
`supermarket_managers` table. A manager sees only assigned supermarkets and
their branches, prices, offers, and store maps. A manager can update only
products linked to an assigned supermarket by a price or an offer. Managers
cannot insert or delete supermarkets.

### RPCs and guard triggers

- `public.admin_set_user_roles(uuid, uuid[])` replaces role assignments.
- `public.admin_set_manager_supermarkets(uuid, uuid[])` replaces manager scope.
- `public.admin_set_user_active(uuid, boolean)` activates or deactivates a user.

These functions are `security definer`, revoke execute from `public` and `anon`,
and repeat permission checks. Guard triggers block self role changes, self
deactivation, permission escalation above the actor, non-Super-Admin changes to
system roles or Super Admin users, and removing the last active Super Admin.
Admin users can create custom roles (`is_system = false`) and assign only
permissions they hold.

Triggers on `auth.users` create a `profiles` row and assign the `customer` role
for each new user. Role values in sign-up metadata are ignored.

### Guest carts

`guest_carts` and `cart_items` have RLS enabled and no policies. `anon` and
`authenticated` have no grants. Only `service_role` can read or write them, so
cart access goes through server route handlers or server actions that check the
cart `token` before they touch a cart.

### Append-only tables

- `price_history`: a trigger blocks `UPDATE` and `DELETE`. A trigger on
  `product_prices` appends a row on insert and on update when price, currency,
  stock, scope, or `price_verified_at` changes.
- `audit_logs`: a trigger blocks `UPDATE` and `DELETE`. Row triggers on 23
  tables append one log row per insert, update, or delete with the actor id when
  known. `supermarket_managers` is audited too. Composite keys use
  `user_id:role_id`, `user_id:supermarket_id`, and `role_id:permission_id`.
  `TRUNCATE` is not blocked (used by the seed).

## Application clients

| File | Key | Use |
| --- | --- | --- |
| `src/lib/supabase/client.ts` | anon | Browser client, RLS enforced. Returns `null` without env values. Cannot read the HttpOnly auth session |
| `src/lib/supabase/server.ts` | anon + request cookies | Server Components and route handlers, RLS enforced for the user. Stores the session in HttpOnly cookies |
| `src/lib/supabase/admin.ts` | service role | Trusted server code only. Throws if called in the browser. Returns `null` without env values |

All clients are typed with `Database` from `src/types/database.ts`.

## Notes and limits

- Migrations use PostgreSQL 15+ features (`unique nulls not distinct`, composite
  foreign keys with `on delete set null (column)`). Hosted Supabase and local
  Supabase CLI stacks satisfy this.
- `product_prices` and `offers` allow one row per product and scope. `branch_id
  null` means the chain-wide price; a branch row is unique per branch.
- `offers.discount_percent` is a generated stored column and cannot be written.
- `audit_logs.id` is a `bigint` identity column, not a UUID.
- `private` is not in the exposed schemas. Do not add it to the API exposed
  schemas.
