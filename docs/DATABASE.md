# Database schema and relationships

Source of truth: `supabase/migrations/`. This document explains the model and
the rules. If this file and the migrations differ, the migrations win.

- Database: Supabase PostgreSQL (15+ features used).
- Currency: AED everywhere (`currency` checks enforce `'AED'`).
- Primary keys: UUID (`gen_random_uuid()`) except `audit_logs.id` (`bigint`
  identity).
- Timestamps: `timestamptz` with `created_at` / `updated_at`. A trigger
  (`private.set_updated_at`) keeps `updated_at` current.
- Text: English and Arabic names on supermarkets, branches, categories, products,
  flyers, offers, store maps, sections, and offers.
- All migrations: `supabase/migrations/0001` to `0014`. Migration `0014` adds
  `store_maps.floor_plan_url` and the public `store-floor-plans` storage bucket
  (upload and manage policies use the `stores.manage` permission).
- Validation: PGlite run of migrations + seed twice, 188 checks passed. Not yet
  pushed to a hosted Supabase project.

## Entity relationship diagram

```mermaid
erDiagram
  auth_users ||--|| profiles : "creates"
  profiles ||--o{ user_roles : "has"
  roles ||--o{ user_roles : "assigned as"
  roles ||--o{ role_permissions : "grants"
  permissions ||--o{ role_permissions : "in"
  profiles ||--o{ supermarket_managers : "manages"
  supermarkets ||--o{ supermarket_managers : "managed by"

  supermarkets ||--o{ branches : "has"
  supermarkets ||--o{ product_prices : "prices at"
  supermarkets ||--o{ flyers : "publishes"
  supermarkets ||--o{ offers : "runs"
  branches ||--o{ product_prices : "branch price"
  branches ||--o{ offers : "branch offer"
  branches ||--o{ store_maps : "has map"
  categories ||--o{ categories : "parent of"
  categories ||--o{ products : "groups"
  categories ||--o{ store_sections : "maps to"

  products ||--o{ product_prices : "priced by"
  products ||--o{ offers : "offered in"
  products ||--o{ price_history : "history of"
  products ||--o{ cart_items : "in"
  products ||--o{ product_locations : "located at"

  product_prices ||..o{ price_history : "logged to (loose id)"

  flyers ||--o{ flyer_pages : "has"
  flyers ||--o{ offers : "contains"
  flyer_pages ||--o{ offers : "shows"

  data_sources ||--o{ flyers : "source of"
  data_sources ||--o{ offers : "source of"
  data_sources ||--o{ product_prices : "source of"
  data_sources ||--o{ data_import_jobs : "runs"
  data_sources ||--o{ price_history : "loose source id"

  profiles ||--o{ data_import_jobs : "triggered by"
  profiles ||--o{ guest_carts : "owns after sign-in"
  guest_carts ||--o{ cart_items : "contains"

  store_maps ||--o{ store_sections : "has"
  store_sections ||--o{ product_locations : "holds"
  store_sections ||--o{ navigation_nodes : "has point"
  store_maps ||--o{ navigation_nodes : "has"
  store_maps ||--o{ navigation_edges : "has"
  navigation_nodes ||--o{ navigation_edges : "from / to"
```

`audit_logs` stands alone. It references actors and records by value, with no
foreign keys, so the log stays immutable.

## Modules and tables

| # | Module | Table(s) |
| --- | --- | --- |
| Users | Users | `profiles` |
| Roles | Roles | `roles`, `role_permissions`, `user_roles` |
| Permissions | Permissions | `permissions` |
| Supermarket assignments | Supermarket assignments | `supermarket_managers` |
| Reports | Reports | view `comparison_statistics` |
| Supermarkets | Supermarkets | `supermarkets` |
| Branches | Branches | `branches` |
| Categories | Categories | `categories` |
| Products | Products | `products` |
| Product prices | Product prices | `product_prices` |
| Price history | Price history | `price_history` |
| Offers | Offers | `offers`, view `active_offers` |
| Flyers | Flyers | `flyers` |
| Flyer pages | Flyer pages | `flyer_pages` |
| Guest carts | Guest carts | `guest_carts` |
| Cart items | Cart items | `cart_items` |
| Store maps | Store maps | `store_maps` |
| Store sections | Store sections | `store_sections` |
| Product locations | Product locations | `product_locations` |
| Navigation nodes | Navigation nodes | `navigation_nodes` |
| Navigation edges | Navigation edges | `navigation_edges` |
| Data sources | Data sources | `data_sources` |
| Data import jobs | Data import jobs | `data_import_jobs` |
| Audit logs | Audit logs | `audit_logs` |

## Tables and foreign keys

### Identity and access

**profiles** - one row per Supabase auth user.
- `id` uuid PK, FK to `auth.users(id)` on delete cascade.
- Trigger `on_auth_user_created` inserts the row when a user signs up.
- `preferred_locale` in (`en`, `ar`); `is_active` false blocks staff permissions.

**roles** - named roles. `name` unique, format `^[a-z][a-z0-9_]{1,39}$`.
`is_system` marks base system roles. Migration `0010_rbac_and_scope.sql` defines
the 6 system roles: `customer`, `supermarket_manager`, `content_editor`,
`data_analyst`, `admin`, `super_admin`. Admin users can add custom roles with
`is_system = false`. System roles cannot be deleted or renamed; only a Super
Admin can edit them.

**permissions** - permission codes. `code` unique, format
`^[a-z][a-z0-9_.]{1,59}$`.

**role_permissions** - role to permission map. PK `(role_id, permission_id)`.
- `role_id` -> `roles(id)` cascade
- `permission_id` -> `permissions(id)` cascade

**user_roles** - role assignment. PK `(user_id, role_id)`.
- `user_id` -> `profiles(id)` cascade
- `role_id` -> `roles(id)` restrict
- `assigned_by` -> `profiles(id)` set null
- Changes go through `admin_set_user_roles` or pass the `user_roles_guard`
  trigger. Guards block self changes, Super Admin changes by non-super actors,
  permission escalation, and loss of the last active Super Admin.

**supermarket_managers** - supermarket scope for managers. PK
`(user_id, supermarket_id)`.
- `user_id` -> `profiles(id)` cascade
- `supermarket_id` -> `supermarkets(id)` cascade
- `assigned_by` -> `profiles(id)` set null; `assigned_at` defaults to `now()`
- Trigger `supermarket_managers_guard` needs `users.manage`, sets
  `assigned_by` and `assigned_at`, and keeps keys immutable on update.
- Changes go through `admin_set_manager_supermarkets`.
- Added in `0010_rbac_and_scope.sql`.

### Catalog

**supermarkets** - chains. `slug` unique. `is_active` controls public read.

**branches** - store locations.
- `supermarket_id` -> `supermarkets(id)` cascade
- `slug` unique per supermarket: unique `(supermarket_id, slug)`
- `emirate` check: Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain,
  Ras Al Khaimah, Fujairah
- `latitude` -90..90, `longitude` -180..180
- Extra unique `(id, supermarket_id)` lets child tables check that a branch
  belongs to the same supermarket.

**categories** - category tree.
- `parent_id` -> `categories(id)` set null; check `parent_id <> id`
- `slug` unique

**products** - catalog items.
- `category_id` -> `categories(id)` set null
- `slug` unique
- `brand`, `barcode` (8-14 digits, unique where not null), `unit`, `quantity`
- `unit` check: piece, g, kg, ml, l, pack, box, bag, bottle, can, jar, tub,
  carton, roll
- `quantity > 0`
- Full-text GIN indexes on `name_en` and `name_ar` (`simple` config).

**data_sources** - provenance for catalog, pricing, and import rows.
- `slug` unique
- `source_type` check: manual, flyer_upload, csv_import, api, scraper, seed

### Imports

**data_import_jobs** - one row per import run.
- `source_id` -> `data_sources(id)` restrict
- `triggered_by` -> `profiles(id)` set null
- `job_type` check: flyers, prices, products, supermarkets, other
- `status` check: pending, running, succeeded, failed, cancelled
- Count fields `>= 0`; `finished_at >= started_at` when both are set.

### Pricing

**product_prices** - current price for a product at a supermarket or branch.
- `product_id` -> `products(id)` cascade
- `supermarket_id` -> `supermarkets(id)` cascade
- `(branch_id, supermarket_id)` -> `branches(id, supermarket_id)` on delete
  set null (`branch_id`). A branch price must belong to the same supermarket.
- `source_id` -> `data_sources(id)` set null
- `verified_by` -> `profiles(id)` set null
- Unique scope: `unique nulls not distinct (product_id, supermarket_id,
  branch_id)`. `branch_id` NULL means one chain-wide price. A branch row is one
  price per branch.
- `price >= 0`; `currency = 'AED'`
- `price_verified_at` NULL means not verified. Do not show unverified rows as
  live prices.
- Trigger `product_prices_record_history` copies each insert and each tracked
  update into `price_history`.

**price_history** - append-only log of price records.
- `product_id` -> `products(id)` restrict
- `supermarket_id` -> `supermarkets(id)` restrict
- `branch_id` -> `branches(id)` restrict
- `product_price_id` and `source_id` are loose references (no FK) so history
  stays valid if the price row or source is removed.
- `change_type` check: created, updated
- `price >= 0`; `currency = 'AED'`
- Trigger `price_history_append_only` blocks UPDATE and DELETE.
- Trigger `record_price_history` on `product_prices` fires AFTER INSERT or
  UPDATE. It writes `created` on insert. On update it writes `updated` when
  price, currency, stock, product, supermarket, branch, or `price_verified_at`
  changes.

### Flyers and offers

**flyers** - promotional flyer.
- `supermarket_id` -> `supermarkets(id)` cascade
- `source_id` -> `data_sources(id)` set null
- `status` check: draft, published, archived
- `valid_to > valid_from`
- Public read: `status = 'published' and valid_to >= now()`.

**flyer_pages** - pages of a flyer.
- `flyer_id` -> `flyers(id)` cascade
- Unique `(flyer_id, page_number)`; `page_number >= 1`; sizes `> 0` when set
- Public read: pages of flyers that are public (`published` and not expired).

**offers** - promotional price for a product.
- `flyer_id` -> `flyers(id)` set null
- `flyer_page_id` -> `flyer_pages(id)` set null
- `product_id` -> `products(id)` cascade
- `supermarket_id` -> `supermarkets(id)` cascade
- `(branch_id, supermarket_id)` -> `branches(id, supermarket_id)` on delete
  set null (`branch_id`)
- `source_id` -> `data_sources(id)` set null
- `verified_by` -> `profiles(id)` set null
- `offer_price >= 0`; `regular_price` null or `> offer_price`
- `valid_to > valid_from`; `currency = 'AED'`
- `discount_percent` is a generated stored column:
  `round((regular_price - offer_price) / regular_price * 100, 2)` when
  `regular_price` is set, positive, and above `offer_price`; otherwise NULL.
  It cannot be written.
- `is_active` is a manual pause switch.

**Active offer rule.** An offer is active only when all are true:
1. `is_active` is true;
2. `valid_from <= now() <= valid_to`;
3. `flyer_id` is NULL, or the flyer is `published` and `valid_to >= now()`.

The rule is enforced in three places: the public RLS policy on `offers`, the
`active_offers` view, and the view's `WHERE` clause. `active_offers` uses
`security_invoker = true`, so caller RLS applies. The view also hides rows with
inactive product, supermarket, or branch. Expired, paused, and draft-flyer
offers never appear in public reads or in the view.

### Guest carts (server-only)

**guest_carts**
- `token` uuid unique; it is the secret cart key.
- `user_id` -> `profiles(id)` set null; set when a guest signs in.
- `status` check: active, converted, abandoned, expired
- `currency = 'AED'`; `expires_at > created_at`
- RLS enabled, no policies, no grants to anon or authenticated. Service role
  only.

**cart_items**
- `cart_id` -> `guest_carts(id)` cascade
- `product_id` -> `products(id)` cascade
- Unique `(cart_id, product_id)`; `quantity` 1..999
- RLS enabled, no policies, no grants to anon or authenticated. Service role
  only.

### Store navigation

Coordinates are metres on the store map. Public reads are allowed for maps in
active branches of active supermarkets through `private.store_map_is_public()`.

**store_maps**
- `branch_id` -> `branches(id)` cascade
- Unique `(branch_id, name_en)`; sizes `> 0` when set

**store_sections**
- `store_map_id` -> `store_maps(id)` cascade
- `category_id` -> `categories(id)` set null
- `section_type` check: aisle, shelf, department, checkout, entrance, service
- Unique `(store_map_id, code)` where `code` is not null
- `x`, `y`, `width`, `height`: set all four or none; `x, y >= 0`;
  `width, height > 0`

**product_locations**
- `product_id` -> `products(id)` cascade
- `store_section_id` -> `store_sections(id)` cascade
- Unique `(product_id, store_section_id)`

**navigation_nodes**
- `store_map_id` -> `store_maps(id)` cascade
- `store_section_id` -> `store_sections(id)` set null
- `node_type` check: entrance, exit, waypoint, junction, checkout, elevator,
  stairs, section
- `x, y >= 0`; extra unique `(id, store_map_id)` for edge checks

**navigation_edges**
- `store_map_id` -> `store_maps(id)` cascade
- `(from_node_id, store_map_id)` -> `navigation_nodes(id, store_map_id)`
  cascade
- `(to_node_id, store_map_id)` -> `navigation_nodes(id, store_map_id)` cascade
- Check `from_node_id <> to_node_id`; unique
  `(store_map_id, from_node_id, to_node_id)`
- `distance_m > 0` when set; `is_bidirectional`; `is_accessible` (step-free)

### Audit

**audit_logs** - append-only change log.
- `id` bigint identity PK.
- `actor_user_id` has no FK; it keeps the original actor id forever.
- `actor_type` check: user, system, service.
- `action` 1..64 chars; `table_name` up to 80 chars.
- Row triggers on 23 tables (all except `price_history` and `audit_logs`)
  write `insert`, `update`, or `delete` rows with `old_data` / `new_data`.
  `supermarket_managers` is audited too.
- Composite primary keys use `user_id:role_id` (`user_roles`),
  `user_id:supermarket_id` (`supermarket_managers`), and
  `role_id:permission_id` (`role_permissions`) as `record_pk`.
- Trigger `audit_logs_append_only` blocks UPDATE and DELETE.
- Read needs `audit.read`. Triggers use `security definer`, so app users do not
  need insert rights.

## Permissions and RLS summary

RLS and grants were replaced in `0011_rbac_catalog_policies.sql` and
`0012_rbac_admin_policies.sql` with granular permissions and supermarket scope.
See `docs/SECURITY.md` for the full rules.

| Table | Public read | Signed-in user | Staff write |
| --- | --- | --- | --- |
| profiles | none | own row; update own name, locale, phone, avatar | `users.manage`; `is_active` via `admin_set_user_active` |
| roles, role_permissions | none | read | `roles.manage`; permission writes and system role edits are Super Admin only |
| permissions | none | read | Super Admin only (no direct API) |
| user_roles | none | own assignments | `roles.manage` via `admin_set_user_roles` or guards |
| supermarket_managers | none | own assignments | `users.manage` via `admin_set_manager_supermarkets` or guards |
| supermarkets | active rows only | same | `supermarkets.manage` scoped; manager update only, admin insert/delete |
| branches | active rows only | same | `supermarkets.manage` scoped |
| categories, products | active rows only | same | `products.manage`; manager products limited to linked products and never delete |
| data_sources | active rows only | same | `imports.manage` |
| product_prices | all | all | `prices.manage` scoped |
| price_history | all (read-only) | read-only | none; trigger/service role only |
| flyers, flyer_pages | published and not expired / pages of public flyers | same | `flyers.manage` |
| offers | active now only | same | `offers.manage` scoped |
| guest_carts, cart_items | denied | denied | service role only |
| store maps, sections, locations, nodes, edges | public maps only | same | `stores.manage` scoped |
| data_import_jobs | none | none | `imports.manage` |
| audit_logs | none | none | read with `audit.read`; append-only |
| view `comparison_statistics` | no access | 0 rows | rows only with `reports.read` (Data Analyst, Admin, Super Admin) |

The 11 permissions are `supermarkets.manage`, `products.manage`,
`prices.manage`, `offers.manage`, `flyers.manage`, `stores.manage`,
`imports.manage`, `users.manage`, `roles.manage`, `audit.read`, and
`reports.read`. Base roles are in `0010_rbac_and_scope.sql` (which remaps
`0009_reference_roles.sql`).

### Report view

`comparison_statistics` uses `security_invoker = true` and includes active
products and active supermarkets only. It returns min, max, average, spread,
supermarket count, verified price count, active offer count, and last verified
time per product. The view keeps rows only when the caller holds `reports.read`
or has no `auth.uid()` (service role and direct SQL). Grants: select to
`authenticated` and `service_role`.

### Scope RPCs

- `admin_set_user_roles(uuid, uuid[])` replaces role assignments.
- `admin_set_manager_supermarkets(uuid, uuid[])` replaces manager scope.
- `admin_set_user_active(uuid, boolean)` changes active status.
- All three are `security definer`, `set search_path = ''`, revoke execute from
  `public` and `anon`, and grant execute to `authenticated` and `service_role`.

## Seed rules

`supabase/seed.sql` is demonstration data only. Supermarkets are "Demo ..."
names. Every price and offer has `price_verified_at = NULL`, `source_id` =
`demo-seed`, and a note that it is not a live quote. The seed clears demo tables
first (which also clears `supermarket_managers` through the supermarket
cascade), keeps roles, permissions, and profiles, and clears the audit log at
the end (TRUNCATE does not fire the row trigger).
