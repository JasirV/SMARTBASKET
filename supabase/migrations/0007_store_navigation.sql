-- =============================================================================
-- SmartBasket UAE - 0007 Store navigation
-- Modules: Store maps, Store sections, Product locations, Navigation nodes,
--          Navigation edges
-- Coordinates are metres on the store map. Public reads are allowed only for
-- maps in active branches of active supermarkets.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 15. Store maps
-- -----------------------------------------------------------------------------

create table public.store_maps (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  name_en text not null,
  name_ar text not null,
  width_m numeric(8, 2),
  height_m numeric(8, 2),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_maps_branch_name_key unique (branch_id, name_en),
  constraint store_maps_name_en_length check (char_length(btrim(name_en)) between 1 and 80),
  constraint store_maps_name_ar_length check (char_length(btrim(name_ar)) between 1 and 80),
  constraint store_maps_width_check check (width_m is null or width_m > 0),
  constraint store_maps_height_check check (height_m is null or height_m > 0)
);

comment on table public.store_maps is
  'Floor map of a branch, used by the future store navigation and aisle modules.';

create index store_maps_branch_id_idx on public.store_maps (branch_id);

-- True when a store map belongs to an active branch of an active supermarket.
-- Security definer keeps the RLS policies short and avoids nested RLS checks.
-- Created after store_maps because the SQL body references that table.
create or replace function private.store_map_is_public(p_store_map_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_maps sm
    join public.branches b on b.id = sm.branch_id
    join public.supermarkets s on s.id = b.supermarket_id
    where sm.id = p_store_map_id
      and sm.is_active
      and b.is_active
      and s.is_active
  );
$$;

comment on function private.store_map_is_public(uuid) is
  'True when the store map is active and belongs to an active branch of an active supermarket.';

create trigger store_maps_set_updated_at
  before update on public.store_maps
  for each row execute function private.set_updated_at();

alter table public.store_maps enable row level security;

create policy "Active store maps in active branches are publicly readable"
  on public.store_maps for select
  to anon, authenticated
  using (private.store_map_is_public(id));

create policy "Catalog writers can manage store maps"
  on public.store_maps for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.store_maps from anon, authenticated;
grant select on table public.store_maps to anon, authenticated;
grant insert, update, delete on table public.store_maps to authenticated;
grant all on table public.store_maps to service_role;

-- -----------------------------------------------------------------------------
-- 16. Store sections (aisles, shelves, departments, checkouts)
-- -----------------------------------------------------------------------------

create table public.store_sections (
  id uuid primary key default gen_random_uuid(),
  store_map_id uuid not null references public.store_maps (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  name_en text not null,
  name_ar text not null,
  code text,
  section_type text not null default 'aisle',
  x numeric(8, 2),
  y numeric(8, 2),
  width numeric(8, 2),
  height numeric(8, 2),
  display_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_sections_type_check check (
    section_type in ('aisle', 'shelf', 'department', 'checkout', 'entrance', 'service')
  ),
  constraint store_sections_code_format check (code is null or code ~ '^[A-Za-z0-9_-]{1,16}$'),
  constraint store_sections_name_en_length check (char_length(btrim(name_en)) between 1 and 80),
  constraint store_sections_name_ar_length check (char_length(btrim(name_ar)) between 1 and 80),
  -- Draw either none of the rectangle columns or all of them.
  constraint store_sections_geometry_check check (
    (x is null and y is null and width is null and height is null)
    or (x is not null and y is not null and width is not null and height is not null)
  ),
  constraint store_sections_bounds_check check (
    (x is null or x >= 0)
    and (y is null or y >= 0)
    and (width is null or width > 0)
    and (height is null or height > 0)
  )
);

comment on table public.store_sections is
  'Aisles, shelves, and departments inside a store map. x, y, width, height are metres on the map.';

create unique index store_sections_map_code_key on public.store_sections (store_map_id, code)
  where code is not null;
create index store_sections_store_map_id_idx on public.store_sections (store_map_id);
create index store_sections_category_id_idx on public.store_sections (category_id);

create trigger store_sections_set_updated_at
  before update on public.store_sections
  for each row execute function private.set_updated_at();

alter table public.store_sections enable row level security;

create policy "Sections of public store maps are publicly readable"
  on public.store_sections for select
  to anon, authenticated
  using (private.store_map_is_public(store_map_id));

create policy "Catalog writers can manage store sections"
  on public.store_sections for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.store_sections from anon, authenticated;
grant select on table public.store_sections to anon, authenticated;
grant insert, update, delete on table public.store_sections to authenticated;
grant all on table public.store_sections to service_role;

-- -----------------------------------------------------------------------------
-- 17. Product locations (where a product sits in a store section)
-- -----------------------------------------------------------------------------

create table public.product_locations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  store_section_id uuid not null references public.store_sections (id) on delete cascade,
  shelf_label text,
  notes text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_locations_section_product_key unique (product_id, store_section_id),
  constraint product_locations_shelf_label_length check (shelf_label is null or char_length(shelf_label) <= 40)
);

comment on table public.product_locations is
  'Maps a product to a store section so the navigation module can guide shoppers.';

create index product_locations_store_section_id_idx on public.product_locations (store_section_id);

create trigger product_locations_set_updated_at
  before update on public.product_locations
  for each row execute function private.set_updated_at();

alter table public.product_locations enable row level security;

create policy "Locations in public store maps are publicly readable"
  on public.product_locations for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.store_sections ss
      where ss.id = product_locations.store_section_id
        and private.store_map_is_public(ss.store_map_id)
    )
  );

create policy "Catalog writers can manage product locations"
  on public.product_locations for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.product_locations from anon, authenticated;
grant select on table public.product_locations to anon, authenticated;
grant insert, update, delete on table public.product_locations to authenticated;
grant all on table public.product_locations to service_role;

-- -----------------------------------------------------------------------------
-- 18. Navigation nodes (points on a store map for route finding)
-- -----------------------------------------------------------------------------

create table public.navigation_nodes (
  id uuid primary key default gen_random_uuid(),
  store_map_id uuid not null references public.store_maps (id) on delete cascade,
  store_section_id uuid references public.store_sections (id) on delete set null,
  node_type text not null default 'waypoint',
  label text,
  x numeric(8, 2) not null,
  y numeric(8, 2) not null,
  is_walkable boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint navigation_nodes_type_check check (
    node_type in ('entrance', 'exit', 'waypoint', 'junction', 'checkout', 'elevator', 'stairs', 'section')
  ),
  constraint navigation_nodes_coords_check check (x >= 0 and y >= 0),
  constraint navigation_nodes_label_length check (label is null or char_length(label) <= 80),
  -- Used by navigation_edges to keep both ends on the same map.
  constraint navigation_nodes_id_map_key unique (id, store_map_id)
);

comment on table public.navigation_nodes is
  'Graph nodes for store navigation: entrances, junctions, checkouts, section points.';

create index navigation_nodes_store_map_id_idx on public.navigation_nodes (store_map_id);
create index navigation_nodes_store_section_id_idx on public.navigation_nodes (store_section_id);

create trigger navigation_nodes_set_updated_at
  before update on public.navigation_nodes
  for each row execute function private.set_updated_at();

alter table public.navigation_nodes enable row level security;

create policy "Nodes of public store maps are publicly readable"
  on public.navigation_nodes for select
  to anon, authenticated
  using (private.store_map_is_public(store_map_id));

create policy "Catalog writers can manage navigation nodes"
  on public.navigation_nodes for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.navigation_nodes from anon, authenticated;
grant select on table public.navigation_nodes to anon, authenticated;
grant insert, update, delete on table public.navigation_nodes to authenticated;
grant all on table public.navigation_nodes to service_role;

-- -----------------------------------------------------------------------------
-- 19. Navigation edges (walkable links between two nodes on the same map)
-- -----------------------------------------------------------------------------

create table public.navigation_edges (
  id uuid primary key default gen_random_uuid(),
  store_map_id uuid not null references public.store_maps (id) on delete cascade,
  from_node_id uuid not null,
  to_node_id uuid not null,
  distance_m numeric(8, 2),
  is_bidirectional boolean not null default true,
  is_accessible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint navigation_edges_no_self_loop check (from_node_id <> to_node_id),
  constraint navigation_edges_distance_check check (distance_m is null or distance_m > 0),
  -- Both nodes must belong to the same store map as the edge.
  constraint navigation_edges_from_node_fk
    foreign key (from_node_id, store_map_id)
    references public.navigation_nodes (id, store_map_id)
    on delete cascade,
  constraint navigation_edges_to_node_fk
    foreign key (to_node_id, store_map_id)
    references public.navigation_nodes (id, store_map_id)
    on delete cascade,
  constraint navigation_edges_pair_key unique (store_map_id, from_node_id, to_node_id)
);

comment on table public.navigation_edges is
  'Walkable connections between navigation nodes. is_bidirectional marks two-way links; is_accessible marks step-free routes.';

create index navigation_edges_to_node_idx on public.navigation_edges (to_node_id, store_map_id);

create trigger navigation_edges_set_updated_at
  before update on public.navigation_edges
  for each row execute function private.set_updated_at();

alter table public.navigation_edges enable row level security;

create policy "Edges of public store maps are publicly readable"
  on public.navigation_edges for select
  to anon, authenticated
  using (private.store_map_is_public(store_map_id));

create policy "Catalog writers can manage navigation edges"
  on public.navigation_edges for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.navigation_edges from anon, authenticated;
grant select on table public.navigation_edges to anon, authenticated;
grant insert, update, delete on table public.navigation_edges to authenticated;
grant all on table public.navigation_edges to service_role;
