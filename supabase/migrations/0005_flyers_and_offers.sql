-- =============================================================================
-- SmartBasket UAE - 0005 Flyers and offers
-- Modules: Flyers, Flyer pages, Offers
-- Rule: expired offers must not appear as active offers. This is enforced in
-- two layers: the public RLS policy on offers and the active_offers view.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 11. Flyers
-- -----------------------------------------------------------------------------

create table public.flyers (
  id uuid primary key default gen_random_uuid(),
  supermarket_id uuid not null references public.supermarkets (id) on delete cascade,
  title_en text not null,
  title_ar text not null,
  description_en text,
  description_ar text,
  status text not null default 'draft',
  valid_from timestamptz not null,
  valid_to timestamptz not null,
  cover_image_url text,
  source_id uuid references public.data_sources (id) on delete set null,
  source_url text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint flyers_status_check check (status in ('draft', 'published', 'archived')),
  constraint flyers_validity_check check (valid_to > valid_from),
  constraint flyers_title_en_length check (char_length(btrim(title_en)) between 1 and 160),
  constraint flyers_title_ar_length check (char_length(btrim(title_ar)) between 1 and 160),
  constraint flyers_source_url_format check (source_url is null or source_url ~ '^https?://')
);

comment on table public.flyers is
  'Supermarket flyers. Public reads only published flyers that are not expired (valid_to >= now()).';

create index flyers_supermarket_id_idx on public.flyers (supermarket_id);
create index flyers_status_idx on public.flyers (status);
create index flyers_validity_idx on public.flyers (valid_from, valid_to);
create index flyers_source_id_idx on public.flyers (source_id);

create trigger flyers_set_updated_at
  before update on public.flyers
  for each row execute function private.set_updated_at();

alter table public.flyers enable row level security;

create policy "Published, non-expired flyers are publicly readable"
  on public.flyers for select
  to anon, authenticated
  using (status = 'published' and valid_to >= now());

create policy "Catalog writers can manage flyers"
  on public.flyers for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.flyers from anon, authenticated;
grant select on table public.flyers to anon, authenticated;
grant insert, update, delete on table public.flyers to authenticated;
grant all on table public.flyers to service_role;

-- -----------------------------------------------------------------------------
-- 12. Flyer pages
-- -----------------------------------------------------------------------------

create table public.flyer_pages (
  id uuid primary key default gen_random_uuid(),
  flyer_id uuid not null references public.flyers (id) on delete cascade,
  page_number integer not null,
  image_url text,
  width_px integer,
  height_px integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint flyer_pages_flyer_page_key unique (flyer_id, page_number),
  constraint flyer_pages_page_number_check check (page_number >= 1),
  constraint flyer_pages_width_check check (width_px is null or width_px > 0),
  constraint flyer_pages_height_check check (height_px is null or height_px > 0)
);

comment on table public.flyer_pages is 'Single pages of a flyer, ordered by page_number.';

create trigger flyer_pages_set_updated_at
  before update on public.flyer_pages
  for each row execute function private.set_updated_at();

alter table public.flyer_pages enable row level security;

create policy "Pages of public flyers are publicly readable"
  on public.flyer_pages for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.flyers f
      where f.id = flyer_pages.flyer_id
        and f.status = 'published'
        and f.valid_to >= now()
    )
  );

create policy "Catalog writers can manage flyer pages"
  on public.flyer_pages for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.flyer_pages from anon, authenticated;
grant select on table public.flyer_pages to anon, authenticated;
grant insert, update, delete on table public.flyer_pages to authenticated;
grant all on table public.flyer_pages to service_role;

-- -----------------------------------------------------------------------------
-- 10. Offers
-- is_active is a manual pause switch. An offer is active only when is_active
-- is true, now() is inside [valid_from, valid_to], and its flyer (if any) is
-- published and not expired.
-- -----------------------------------------------------------------------------

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  flyer_id uuid references public.flyers (id) on delete set null,
  flyer_page_id uuid references public.flyer_pages (id) on delete set null,
  product_id uuid not null references public.products (id) on delete cascade,
  supermarket_id uuid not null references public.supermarkets (id) on delete cascade,
  branch_id uuid,
  title_en text,
  title_ar text,
  offer_price numeric(10, 2) not null,
  regular_price numeric(10, 2),
  discount_percent numeric(5, 2) generated always as (
    case
      when regular_price is not null and regular_price > 0 and regular_price > offer_price
        then round(((regular_price - offer_price) / regular_price) * 100, 2)
      else null
    end
  ) stored,
  currency text not null default 'AED',
  valid_from timestamptz not null,
  valid_to timestamptz not null,
  is_active boolean not null default true,
  source_id uuid references public.data_sources (id) on delete set null,
  source_url text,
  price_verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint offers_offer_price_check check (offer_price >= 0),
  constraint offers_regular_price_check check (regular_price is null or regular_price > offer_price),
  constraint offers_currency_check check (currency = 'AED'),
  constraint offers_validity_check check (valid_to > valid_from),
  constraint offers_source_url_format check (source_url is null or source_url ~ '^https?://'),
  -- A branch offer must belong to the same supermarket as the offer.
  constraint offers_branch_supermarket_fk
    foreign key (branch_id, supermarket_id)
    references public.branches (id, supermarket_id)
    on delete set null (branch_id)
);

comment on table public.offers is
  'Promotional prices for a product at a supermarket or branch, valid between valid_from and valid_to.';
comment on column public.offers.is_active is
  'Manual switch. An offer is active only when is_active is true and now() is inside the validity period.';
comment on column public.offers.discount_percent is
  'Generated discount percentage from regular_price and offer_price. NULL when regular_price is unknown.';
comment on column public.offers.price_verified_at is
  'When the offer price was last verified. NULL means not verified.';

create index offers_product_id_idx on public.offers (product_id);
create index offers_supermarket_id_idx on public.offers (supermarket_id);
create index offers_branch_supermarket_idx on public.offers (branch_id, supermarket_id);
create index offers_flyer_id_idx on public.offers (flyer_id);
create index offers_flyer_page_id_idx on public.offers (flyer_page_id);
create index offers_validity_idx on public.offers (valid_from, valid_to);
create index offers_active_window_idx on public.offers (valid_to) where is_active;

create trigger offers_set_updated_at
  before update on public.offers
  for each row execute function private.set_updated_at();

alter table public.offers enable row level security;

-- Public callers see only offers that are active right now.
create policy "Active offers are publicly readable"
  on public.offers for select
  to anon, authenticated
  using (
    is_active
    and valid_from <= now()
    and valid_to >= now()
    and (
      flyer_id is null
      or exists (
        select 1
        from public.flyers f
        where f.id = offers.flyer_id
          and f.status = 'published'
          and f.valid_to >= now()
      )
    )
  );

create policy "Catalog writers can manage offers"
  on public.offers for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.offers from anon, authenticated;
grant select on table public.offers to anon, authenticated;
grant insert, update, delete on table public.offers to authenticated;
grant all on table public.offers to service_role;

-- -----------------------------------------------------------------------------
-- Active offers view
-- security_invoker = true makes PostgreSQL apply the caller's RLS policies.
-- The view repeats all time and status checks so catalog writers also get only
-- currently active offers from this view.
-- -----------------------------------------------------------------------------

create view public.active_offers
with (security_invoker = true)
as
select
  o.id,
  o.product_id,
  p.slug as product_slug,
  p.name_en as product_name_en,
  p.name_ar as product_name_ar,
  p.brand as product_brand,
  p.unit as product_unit,
  p.quantity as product_quantity,
  p.image_url as product_image_url,
  c.slug as category_slug,
  o.supermarket_id,
  s.slug as supermarket_slug,
  s.name_en as supermarket_name_en,
  s.name_ar as supermarket_name_ar,
  o.branch_id,
  b.name_en as branch_name_en,
  b.name_ar as branch_name_ar,
  b.emirate as branch_emirate,
  o.flyer_id,
  o.flyer_page_id,
  o.title_en,
  o.title_ar,
  o.offer_price,
  o.regular_price,
  o.discount_percent,
  o.currency,
  o.valid_from,
  o.valid_to,
  o.price_verified_at
from public.offers o
join public.products p on p.id = o.product_id
join public.supermarkets s on s.id = o.supermarket_id
left join public.categories c on c.id = p.category_id
left join public.branches b on b.id = o.branch_id
where o.is_active
  and o.valid_from <= now()
  and o.valid_to >= now()
  and p.is_active
  and s.is_active
  and (o.branch_id is null or b.is_active)
  and (
    o.flyer_id is null
    or exists (
      select 1
      from public.flyers f
      where f.id = o.flyer_id
        and f.status = 'published'
        and f.valid_to >= now()
    )
  );

comment on view public.active_offers is
  'Offers that are active now. Excludes expired, paused, draft-flyer, and inactive catalog rows.';

grant select on public.active_offers to anon, authenticated, service_role;
