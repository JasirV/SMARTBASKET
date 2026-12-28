-- =============================================================================
-- SmartBasket UAE - 0011 RBAC catalog, pricing, flyer, and store policies
-- Replaces the old catalog.write / imports.write policies with granular,
-- supermarket-scoped policies. Public read policies stay unchanged.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Supermarkets
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage supermarkets" on public.supermarkets;

create policy "Managers can read managed supermarkets"
  on public.supermarkets for select
  to authenticated
  using (private.current_user_can_manage_supermarket(id));

create policy "Admins can create supermarkets"
  on public.supermarkets for insert
  to authenticated
  with check (
    private.current_user_has_permission('supermarkets.manage')
    and private.current_user_is_admin()
  );

create policy "Managers can update managed supermarkets"
  on public.supermarkets for update
  to authenticated
  using (private.current_user_can_manage_supermarket(id))
  with check (private.current_user_can_manage_supermarket(id));

create policy "Admins can delete supermarkets"
  on public.supermarkets for delete
  to authenticated
  using (
    private.current_user_has_permission('supermarkets.manage')
    and private.current_user_is_admin()
  );

-- -----------------------------------------------------------------------------
-- Branches
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage branches" on public.branches;

create policy "Managers can read managed branches"
  on public.branches for select
  to authenticated
  using (private.current_user_can_manage_supermarket(supermarket_id));

create policy "Managers can create branches in managed supermarkets"
  on public.branches for insert
  to authenticated
  with check (private.current_user_can_manage_supermarket(supermarket_id));

create policy "Managers can update managed branches"
  on public.branches for update
  to authenticated
  using (private.current_user_can_manage_supermarket(supermarket_id))
  with check (private.current_user_can_manage_supermarket(supermarket_id));

create policy "Managers can delete managed branches"
  on public.branches for delete
  to authenticated
  using (private.current_user_can_manage_supermarket(supermarket_id));

-- -----------------------------------------------------------------------------
-- Categories (global catalog content)
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage categories" on public.categories;

create policy "Product content editors can read all categories"
  on public.categories for select
  to authenticated
  using (private.current_user_can_manage_product_global());

create policy "Product content editors can manage categories"
  on public.categories for all
  to authenticated
  using (private.current_user_can_manage_product_global())
  with check (private.current_user_can_manage_product_global());

-- -----------------------------------------------------------------------------
-- Products
-- Supermarket managers can create products and edit products that already
-- have a price or offer at one of their assigned supermarkets. Only global
-- product editors (content editor, admin, super admin) can delete products.
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage products" on public.products;

create policy "Product managers can read all products"
  on public.products for select
  to authenticated
  using (private.current_user_has_permission('products.manage'));

create policy "Product managers can create products"
  on public.products for insert
  to authenticated
  with check (private.current_user_has_permission('products.manage'));

create policy "Product managers can update allowed products"
  on public.products for update
  to authenticated
  using (
    private.current_user_can_manage_product_global()
    or private.current_user_can_manage_product(id)
  )
  with check (
    private.current_user_can_manage_product_global()
    or private.current_user_can_manage_product(id)
  );

create policy "Product editors can delete products"
  on public.products for delete
  to authenticated
  using (private.current_user_can_manage_product_global());

-- -----------------------------------------------------------------------------
-- Product prices (scoped to assigned supermarkets for managers)
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage product prices" on public.product_prices;

create policy "Price managers can write allowed prices"
  on public.product_prices for all
  to authenticated
  using (private.current_user_can_manage_price(supermarket_id))
  with check (private.current_user_can_manage_price(supermarket_id));

-- -----------------------------------------------------------------------------
-- Flyers and flyer pages (content editors, admins, super admins)
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage flyers" on public.flyers;

create policy "Flyer editors can read all flyers"
  on public.flyers for select
  to authenticated
  using (private.current_user_has_permission('flyers.manage'));

create policy "Flyer editors can manage flyers"
  on public.flyers for all
  to authenticated
  using (private.current_user_has_permission('flyers.manage'))
  with check (private.current_user_has_permission('flyers.manage'));

drop policy if exists "Catalog writers can manage flyer pages" on public.flyer_pages;

create policy "Flyer editors can read all flyer pages"
  on public.flyer_pages for select
  to authenticated
  using (private.current_user_has_permission('flyers.manage'));

create policy "Flyer editors can manage flyer pages"
  on public.flyer_pages for all
  to authenticated
  using (private.current_user_has_permission('flyers.manage'))
  with check (private.current_user_has_permission('flyers.manage'));

-- -----------------------------------------------------------------------------
-- Offers (scoped to assigned supermarkets for managers; global for editors)
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage offers" on public.offers;

create policy "Offer managers can read all offers"
  on public.offers for select
  to authenticated
  using (private.current_user_has_permission('offers.manage'));

create policy "Offer managers can write allowed offers"
  on public.offers for all
  to authenticated
  using (private.current_user_can_manage_offer(supermarket_id))
  with check (private.current_user_can_manage_offer(supermarket_id));

-- -----------------------------------------------------------------------------
-- Data sources and data import jobs (admin / super admin)
-- -----------------------------------------------------------------------------

drop policy if exists "Importers can manage data sources" on public.data_sources;

create policy "Import managers can read all data sources"
  on public.data_sources for select
  to authenticated
  using (private.current_user_has_permission('imports.manage'));

create policy "Import managers can manage data sources"
  on public.data_sources for all
  to authenticated
  using (private.current_user_has_permission('imports.manage'))
  with check (private.current_user_has_permission('imports.manage'));

drop policy if exists "Importers can manage data import jobs" on public.data_import_jobs;

create policy "Import managers can manage data import jobs"
  on public.data_import_jobs for all
  to authenticated
  using (private.current_user_has_permission('imports.manage'))
  with check (private.current_user_has_permission('imports.manage'));

-- -----------------------------------------------------------------------------
-- Store maps and navigation (scoped through branch -> supermarket)
-- -----------------------------------------------------------------------------

drop policy if exists "Catalog writers can manage store maps" on public.store_maps;

create policy "Store managers can read managed store maps"
  on public.store_maps for select
  to authenticated
  using (private.current_user_can_manage_store_map(id));

create policy "Store managers can create maps for managed branches"
  on public.store_maps for insert
  to authenticated
  with check (private.current_user_can_manage_store_branch(branch_id));

create policy "Store managers can update managed store maps"
  on public.store_maps for update
  to authenticated
  using (private.current_user_can_manage_store_map(id))
  with check (
    private.current_user_can_manage_store_map(id)
    and private.current_user_can_manage_store_branch(branch_id)
  );

create policy "Store managers can delete managed store maps"
  on public.store_maps for delete
  to authenticated
  using (private.current_user_can_manage_store_map(id));

drop policy if exists "Catalog writers can manage store sections" on public.store_sections;

create policy "Store managers can read managed store sections"
  on public.store_sections for select
  to authenticated
  using (private.current_user_can_manage_store_map(store_map_id));

create policy "Store managers can manage store sections"
  on public.store_sections for all
  to authenticated
  using (private.current_user_can_manage_store_map(store_map_id))
  with check (private.current_user_can_manage_store_map(store_map_id));

drop policy if exists "Catalog writers can manage product locations" on public.product_locations;

create policy "Store managers can read managed product locations"
  on public.product_locations for select
  to authenticated
  using (private.current_user_can_manage_section(store_section_id));

create policy "Store managers can manage product locations"
  on public.product_locations for all
  to authenticated
  using (private.current_user_can_manage_section(store_section_id))
  with check (private.current_user_can_manage_section(store_section_id));

drop policy if exists "Catalog writers can manage navigation nodes" on public.navigation_nodes;

create policy "Store managers can read managed navigation nodes"
  on public.navigation_nodes for select
  to authenticated
  using (private.current_user_can_manage_store_map(store_map_id));

create policy "Store managers can manage navigation nodes"
  on public.navigation_nodes for all
  to authenticated
  using (private.current_user_can_manage_store_map(store_map_id))
  with check (private.current_user_can_manage_store_map(store_map_id));

drop policy if exists "Catalog writers can manage navigation edges" on public.navigation_edges;

create policy "Store managers can read managed navigation edges"
  on public.navigation_edges for select
  to authenticated
  using (private.current_user_can_manage_store_map(store_map_id));

create policy "Store managers can manage navigation edges"
  on public.navigation_edges for all
  to authenticated
  using (private.current_user_can_manage_store_map(store_map_id))
  with check (private.current_user_can_manage_store_map(store_map_id));
