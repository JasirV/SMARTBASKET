-- =============================================================================
-- SmartBasket UAE - 0002 Catalog
-- Modules: Supermarkets, Branches, Categories, Products
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 4. Supermarkets
-- -----------------------------------------------------------------------------

create table public.supermarkets (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  name_en text not null,
  name_ar text not null,
  description_en text,
  description_ar text,
  logo_url text,
  website_url text,
  display_order smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint supermarkets_slug_key unique (slug),
  constraint supermarkets_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint supermarkets_name_en_length check (char_length(btrim(name_en)) between 1 and 120),
  constraint supermarkets_name_ar_length check (char_length(btrim(name_ar)) between 1 and 120),
  constraint supermarkets_website_url_format check (website_url is null or website_url ~ '^https?://')
);

comment on table public.supermarkets is 'Supermarket chains. Public reads only active rows.';

create index supermarkets_active_idx on public.supermarkets (is_active, display_order);

create trigger supermarkets_set_updated_at
  before update on public.supermarkets
  for each row execute function private.set_updated_at();

alter table public.supermarkets enable row level security;

create policy "Supermarkets are publicly readable when active"
  on public.supermarkets for select
  to anon, authenticated
  using (is_active);

create policy "Catalog writers can manage supermarkets"
  on public.supermarkets for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.supermarkets from anon, authenticated;
grant select on table public.supermarkets to anon, authenticated;
grant insert, update, delete on table public.supermarkets to authenticated;
grant all on table public.supermarkets to service_role;

-- -----------------------------------------------------------------------------
-- 5. Branches
-- -----------------------------------------------------------------------------

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  supermarket_id uuid not null references public.supermarkets (id) on delete cascade,
  slug text not null,
  name_en text not null,
  name_ar text not null,
  emirate text not null,
  area text,
  address_line text,
  latitude numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  phone text,
  opening_hours jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint branches_supermarket_slug_key unique (supermarket_id, slug),
  constraint branches_id_supermarket_key unique (id, supermarket_id),
  constraint branches_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint branches_name_en_length check (char_length(btrim(name_en)) between 1 and 120),
  constraint branches_name_ar_length check (char_length(btrim(name_ar)) between 1 and 120),
  constraint branches_emirate_check check (
    emirate in (
      'Abu Dhabi',
      'Dubai',
      'Sharjah',
      'Ajman',
      'Umm Al Quwain',
      'Ras Al Khaimah',
      'Fujairah'
    )
  ),
  constraint branches_latitude_check check (latitude between -90 and 90),
  constraint branches_longitude_check check (longitude between -180 and 180),
  constraint branches_phone_length check (phone is null or char_length(phone) <= 32),
  constraint branches_opening_hours_check check (
    opening_hours is null or jsonb_typeof(opening_hours) in ('object', 'array')
  )
);

comment on table public.branches is 'Supermarket branches with UAE emirate and map coordinates.';

create index branches_supermarket_id_idx on public.branches (supermarket_id);
create index branches_emirate_idx on public.branches (emirate);
create index branches_active_idx on public.branches (is_active) where is_active;

create trigger branches_set_updated_at
  before update on public.branches
  for each row execute function private.set_updated_at();

alter table public.branches enable row level security;

create policy "Branches are publicly readable when active"
  on public.branches for select
  to anon, authenticated
  using (
    is_active
    and exists (
      select 1
      from public.supermarkets s
      where s.id = branches.supermarket_id and s.is_active
    )
  );

create policy "Catalog writers can manage branches"
  on public.branches for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.branches from anon, authenticated;
grant select on table public.branches to anon, authenticated;
grant insert, update, delete on table public.branches to authenticated;
grant all on table public.branches to service_role;

-- -----------------------------------------------------------------------------
-- 6. Categories
-- -----------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete set null,
  slug text not null,
  name_en text not null,
  name_ar text not null,
  icon text,
  display_order smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_slug_key unique (slug),
  constraint categories_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint categories_name_en_length check (char_length(btrim(name_en)) between 1 and 120),
  constraint categories_name_ar_length check (char_length(btrim(name_ar)) between 1 and 120),
  constraint categories_parent_not_self check (parent_id is null or parent_id <> id),
  constraint categories_icon_length check (icon is null or char_length(icon) <= 60)
);

comment on table public.categories is 'Product categories. parent_id allows a simple category tree.';

create index categories_parent_id_idx on public.categories (parent_id);

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function private.set_updated_at();

alter table public.categories enable row level security;

create policy "Categories are publicly readable when active"
  on public.categories for select
  to anon, authenticated
  using (is_active);

create policy "Catalog writers can manage categories"
  on public.categories for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.categories from anon, authenticated;
grant select on table public.categories to anon, authenticated;
grant insert, update, delete on table public.categories to authenticated;
grant all on table public.categories to service_role;

-- -----------------------------------------------------------------------------
-- 7. Products
-- unit is the unit of measure for quantity:
--   1 l / 500 g / 1 kg / 30 piece / 1 pack
-- -----------------------------------------------------------------------------

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  slug text not null,
  name_en text not null,
  name_ar text not null,
  brand text,
  barcode text,
  unit text not null,
  quantity numeric(10, 3) not null default 1,
  description_en text,
  description_ar text,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_slug_key unique (slug),
  constraint products_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint products_name_en_length check (char_length(btrim(name_en)) between 1 and 160),
  constraint products_name_ar_length check (char_length(btrim(name_ar)) between 1 and 160),
  constraint products_brand_length check (brand is null or char_length(btrim(brand)) between 1 and 80),
  constraint products_barcode_format check (barcode is null or barcode ~ '^[0-9]{8,14}$'),
  constraint products_unit_check check (
    unit in (
      'piece', 'g', 'kg', 'ml', 'l',
      'pack', 'box', 'bag', 'bottle', 'can', 'jar', 'tub', 'carton', 'roll'
    )
  ),
  constraint products_quantity_check check (quantity > 0)
);

comment on column public.products.unit is 'Unit of measure for quantity (piece, g, kg, ml, l, pack, box, ...).';
comment on column public.products.quantity is 'Amount in the stated unit, for example quantity 1 unit l, or quantity 500 unit g.';

create unique index products_barcode_key on public.products (barcode) where barcode is not null;
create index products_category_id_idx on public.products (category_id);
create index products_active_idx on public.products (is_active) where is_active;
create index products_brand_idx on public.products (lower(brand));
create index products_name_en_search_idx on public.products using gin (to_tsvector('simple', name_en));
create index products_name_ar_search_idx on public.products using gin (to_tsvector('simple', name_ar));

create trigger products_set_updated_at
  before update on public.products
  for each row execute function private.set_updated_at();

alter table public.products enable row level security;

create policy "Products are publicly readable when active"
  on public.products for select
  to anon, authenticated
  using (is_active);

create policy "Catalog writers can manage products"
  on public.products for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;
grant all on table public.products to service_role;

-- -----------------------------------------------------------------------------
-- 20. Data sources (created here because catalog, pricing, and import tables
--     reference it). Data import jobs follow in 0003.
-- -----------------------------------------------------------------------------

create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  name text not null,
  description text,
  source_type text not null,
  base_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint data_sources_slug_key unique (slug),
  constraint data_sources_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint data_sources_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint data_sources_type_check check (
    source_type in ('manual', 'flyer_upload', 'csv_import', 'api', 'scraper', 'seed')
  ),
  constraint data_sources_base_url_format check (base_url is null or base_url ~ '^https?://')
);

comment on table public.data_sources is
  'Where price, offer, and catalog data comes from. Keeps provenance for verification.';

create trigger data_sources_set_updated_at
  before update on public.data_sources
  for each row execute function private.set_updated_at();

alter table public.data_sources enable row level security;

create policy "Data sources are publicly readable when active"
  on public.data_sources for select
  to anon, authenticated
  using (is_active);

create policy "Importers can manage data sources"
  on public.data_sources for all
  to authenticated
  using (private.current_user_has_permission('imports.write'))
  with check (private.current_user_has_permission('imports.write'));

revoke all on table public.data_sources from anon, authenticated;
grant select on table public.data_sources to anon, authenticated;
grant insert, update, delete on table public.data_sources to authenticated;
grant all on table public.data_sources to service_role;
