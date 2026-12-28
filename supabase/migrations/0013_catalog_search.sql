-- =============================================================================
-- SmartBasket UAE - 0013 Catalog search
-- Server-side product search (PostgreSQL full-text search), filter options,
-- and supporting indexes. No external search service is used.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Text helpers (immutable so expression indexes can use them)
-- -----------------------------------------------------------------------------

-- Lowercase text, remove Arabic diacritics, and unify common Arabic letters.
create or replace function private.normalize_search_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(
    translate(
      regexp_replace(coalesce(p_text, ''), U&'[\064B-\0652\0670\0640]', '', 'g'),
      'أإآٱىة',
      'اااايه'
    )
  );
$$;

comment on function private.normalize_search_text(text) is
  'Lowercases search text and normalizes Arabic diacritics and letter variants.';

-- Builds a prefix tsquery. Every token also gets a variant with the Arabic
-- definite article, so a search for "طماطم" also matches "الطماطم".
create or replace function private.build_search_tsquery(p_text text)
returns tsquery
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_clean text;
  v_query text;
begin
  v_clean := private.normalize_search_text(p_text);
  if v_clean is null or btrim(v_clean) = '' then
    return null;
  end if;

  select string_agg('(' || s.token || ':* | ال' || s.token || ':*)', ' & ' order by s.ord)
  into v_query
  from (
    select regexp_replace(t.tok, '[^[:alnum:]]', '', 'g') as token, t.ord
    from regexp_split_to_table(btrim(v_clean), '\s+') with ordinality as t(tok, ord)
  ) s
  where s.token <> '';

  if v_query is null then
    return null;
  end if;

  return to_tsquery('simple', v_query);
exception
  when others then
    return null;
end;
$$;

comment on function private.build_search_tsquery(text) is
  'Builds an AND prefix tsquery from user text. Returns NULL for empty or invalid input.';

create or replace function private.product_search_vector(
  p_name_en text,
  p_name_ar text,
  p_brand text,
  p_barcode text
)
returns tsvector
language sql
immutable
set search_path = ''
as $$
  select to_tsvector(
    'simple',
    private.normalize_search_text(
      coalesce(p_name_en, '') || ' ' ||
      coalesce(p_name_ar, '') || ' ' ||
      coalesce(p_brand, '') || ' ' ||
      coalesce(p_barcode, '')
    )
  );
$$;

comment on function private.product_search_vector(text, text, text, text) is
  'Normalized search vector for a product: names, brand, and barcode.';

create or replace function private.category_search_vector(p_name_en text, p_name_ar text)
returns tsvector
language sql
immutable
set search_path = ''
as $$
  select to_tsvector(
    'simple',
    private.normalize_search_text(coalesce(p_name_en, '') || ' ' || coalesce(p_name_ar, ''))
  );
$$;

comment on function private.category_search_vector(text, text) is
  'Normalized search vector for a category name in English and Arabic.';

-- -----------------------------------------------------------------------------
-- Search indexes
-- -----------------------------------------------------------------------------

create index if not exists products_search_doc_idx
  on public.products
  using gin (private.product_search_vector(name_en, name_ar, brand, barcode));

create index if not exists categories_search_doc_idx
  on public.categories
  using gin (private.category_search_vector(name_en, name_ar));

create index if not exists supermarkets_search_doc_idx
  on public.supermarkets
  using gin (to_tsvector('simple', private.normalize_search_text(coalesce(name_en, '') || ' ' || coalesce(name_ar, ''))));

create index if not exists branches_search_doc_idx
  on public.branches
  using gin (to_tsvector('simple', private.normalize_search_text(coalesce(name_en, '') || ' ' || coalesce(name_ar, ''))));

create index if not exists products_barcode_prefix_idx
  on public.products (barcode text_pattern_ops)
  where barcode is not null;

create index if not exists branches_emirate_supermarket_idx
  on public.branches (emirate, supermarket_id)
  where is_active;

create index if not exists product_prices_product_stock_idx
  on public.product_prices (product_id)
  where is_in_stock;

create index if not exists offers_active_product_idx
  on public.offers (product_id, valid_to)
  where is_active;

-- -----------------------------------------------------------------------------
-- Filter options for the search page
-- -----------------------------------------------------------------------------

create or replace function public.catalog_filter_options()
returns table (
  facet text,
  value text,
  label_en text,
  label_ar text,
  display_order integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    'supermarket'::text as facet,
    s.slug as value,
    s.name_en as label_en,
    s.name_ar as label_ar,
    s.display_order::integer as display_order
  from public.supermarkets s
  where s.is_active

  union all

  select
    'category'::text,
    c.slug,
    c.name_en,
    c.name_ar,
    (c.display_order + 1000)::integer
  from public.categories c
  where c.is_active

  union all

  select
    'brand'::text,
    b.brand,
    b.brand,
    b.brand,
    (row_number() over (order by lower(b.brand)))::integer
  from (
    select distinct p.brand
    from public.products p
    where p.is_active and p.brand is not null and btrim(p.brand) <> ''
  ) b

  union all

  select
    'unit'::text,
    u.unit,
    u.unit,
    u.unit,
    (row_number() over (order by u.unit))::integer
  from (
    select distinct p.unit
    from public.products p
    where p.is_active
  ) u

  order by 1, 5;
$$;

comment on function public.catalog_filter_options() is
  'Active supermarkets, categories, brands, and product units for search filters. Respects caller RLS.';

revoke all on function public.catalog_filter_options() from public;
grant execute on function public.catalog_filter_options() to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Product search
--
-- Returns one row per product with the best current price in scope.
-- An active offer counts as a price. If a product and store have both an
-- offer and a shelf price, the lower amount wins. The best price across
-- stores is selected first, then filters are applied.
--
-- Unit price rules:
--   g, kg  -> AED per kg (g / 1000)
--   ml, l  -> AED per litre (ml / 1000)
--   others -> AED per item (piece, pack, box, bag, bottle, can, jar, tub,
--             carton, roll)
-- Amounts are never compared across different bases.
--
-- security invoker: caller RLS controls which products, prices, and offers
-- are visible. Active offers come from the public.active_offers view and are
-- joined back to offers for updated_at.
-- -----------------------------------------------------------------------------

create or replace function public.search_catalog_products(
  p_query text default null,
  p_emirate text default null,
  p_supermarket text default null,
  p_category text default null,
  p_brand text default null,
  p_unit text default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_offer text default null,
  p_sort text default 'relevance',
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  product_id uuid,
  product_slug text,
  name_en text,
  name_ar text,
  brand text,
  barcode text,
  unit text,
  quantity numeric,
  image_url text,
  category_id uuid,
  category_slug text,
  category_name_en text,
  category_name_ar text,
  supermarket_id uuid,
  supermarket_slug text,
  supermarket_name_en text,
  supermarket_name_ar text,
  branch_id uuid,
  branch_name_en text,
  branch_name_ar text,
  branch_emirate text,
  lowest_price numeric,
  offer_price numeric,
  regular_price numeric,
  discount_percent numeric,
  is_offer boolean,
  price_verified_at timestamptz,
  last_updated timestamptz,
  unit_price numeric,
  unit_price_basis text,
  store_count integer,
  is_demo boolean,
  rank real,
  total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
with recursive params as (
  select
    private.normalize_search_text(nullif(btrim(coalesce(p_query, '')), '')) as query_norm,
    private.build_search_tsquery(p_query) as tsq,
    nullif(btrim(coalesce(p_emirate, '')), '') as emirate,
    nullif(btrim(coalesce(p_supermarket, '')), '') as supermarket_slug,
    nullif(btrim(coalesce(p_category, '')), '') as category_slug,
    nullif(btrim(coalesce(p_brand, '')), '') as brand,
    nullif(btrim(coalesce(p_unit, '')), '') as unit,
    case when p_min_price is null then null else greatest(p_min_price, 0) end as min_price,
    case when p_max_price is null then null else greatest(p_max_price, 0) end as max_price,
    case when lower(coalesce(p_offer, '')) in ('with', 'without') then lower(p_offer) else null end as offer_filter,
    case
      when p_sort in ('lowest_price', 'highest_price', 'largest_discount', 'recently_updated', 'relevance')
        then p_sort
      else 'relevance'
    end as sort_key,
    least(greatest(coalesce(p_limit, 12), 1), 48) as limit_value,
    greatest(coalesce(p_offset, 0), 0) as offset_value
),
category_tree as (
  select c.id
  from public.categories c
  cross join params pr
  where pr.category_slug is not null
    and c.slug = pr.category_slug
    and c.is_active

  union all

  select child.id
  from public.categories child
  join category_tree ct on child.parent_id = ct.id
  where child.is_active
),
candidate_rows as (
  -- Active offers (branch or chain-wide)
  select
    ao.product_id,
    ao.supermarket_id,
    ao.branch_id,
    case when ao.branch_id is null then null else b.emirate end as branch_emirate,
    true as is_offer,
    ao.offer_price as effective_price,
    ao.offer_price,
    ao.regular_price,
    ao.discount_percent::numeric as discount_percent,
    ao.price_verified_at,
    o.updated_at as candidate_updated_at,
    s.display_order,
    coalesce(ds.slug = 'demo-seed', false) as is_demo
  from public.active_offers ao
  join public.offers o on o.id = ao.id
  join public.supermarkets s on s.id = ao.supermarket_id and s.is_active
  left join public.branches b on b.id = ao.branch_id and b.is_active
  left join public.data_sources ds on ds.id = o.source_id
  cross join params pr
  where (ao.branch_id is null or b.id is not null)
    and (pr.supermarket_slug is null or s.slug = pr.supermarket_slug)
    and (
      pr.emirate is null
      or (ao.branch_id is not null and b.emirate = pr.emirate)
      or (
        ao.branch_id is null
        and exists (
          select 1
          from public.branches sb
          where sb.supermarket_id = ao.supermarket_id
            and sb.emirate = pr.emirate
            and sb.is_active
        )
      )
    )

  union all

  -- Current shelf prices (branch or chain-wide)
  select
    pp.product_id,
    pp.supermarket_id,
    pp.branch_id,
    case when pp.branch_id is null then null else b.emirate end,
    false,
    pp.price,
    null::numeric,
    null::numeric,
    null::numeric,
    pp.price_verified_at,
    pp.updated_at,
    s.display_order,
    coalesce(ds.slug = 'demo-seed', false)
  from public.product_prices pp
  join public.supermarkets s on s.id = pp.supermarket_id and s.is_active
  left join public.branches b on b.id = pp.branch_id and b.is_active
  left join public.data_sources ds on ds.id = pp.source_id
  cross join params pr
  where pp.is_in_stock
    and (pp.branch_id is null or b.id is not null)
    and (pr.supermarket_slug is null or s.slug = pr.supermarket_slug)
    and (
      pr.emirate is null
      or (pp.branch_id is not null and b.emirate = pr.emirate)
      or (
        pp.branch_id is null
        and exists (
          select 1
          from public.branches sb
          where sb.supermarket_id = pp.supermarket_id
            and sb.emirate = pr.emirate
            and sb.is_active
        )
      )
    )
),
matched_products as (
  select
    p.id,
    p.slug,
    p.name_en,
    p.name_ar,
    p.brand,
    p.barcode,
    p.unit,
    p.quantity,
    p.image_url,
    p.category_id,
    p.updated_at,
    c.slug as category_slug,
    c.name_en as category_name_en,
    c.name_ar as category_name_ar,
    pr.tsq,
    pr.query_norm
  from public.products p
  left join public.categories c on c.id = p.category_id and c.is_active
  cross join params pr
  where p.is_active
    and (pr.category_slug is null or p.category_id in (select id from category_tree))
    and (pr.brand is null or lower(coalesce(p.brand, '')) = lower(pr.brand))
    and (pr.unit is null or p.unit = pr.unit)
    and (
      pr.query_norm is null
      or (p.barcode is not null and p.barcode like pr.query_norm || '%')
      or (
        pr.tsq is not null
        and (
          private.product_search_vector(p.name_en, p.name_ar, p.brand, p.barcode) @@ pr.tsq
          or (c.id is not null and private.category_search_vector(c.name_en, c.name_ar) @@ pr.tsq)
          or exists (
            select 1
            from candidate_rows cr
            join public.supermarkets cs on cs.id = cr.supermarket_id
            left join public.branches cb on cb.id = cr.branch_id
            where cr.product_id = p.id
              and (
                to_tsvector('simple', private.normalize_search_text(coalesce(cs.name_en, '') || ' ' || coalesce(cs.name_ar, ''))) @@ pr.tsq
                or (
                  cb.id is not null
                  and to_tsvector('simple', private.normalize_search_text(coalesce(cb.name_en, '') || ' ' || coalesce(cb.name_ar, ''))) @@ pr.tsq
                )
              )
          )
        )
      )
    )
),
best_rows as (
  select distinct on (cr.product_id)
    cr.product_id,
    cr.supermarket_id,
    cr.branch_id,
    cr.branch_emirate,
    cr.is_offer,
    cr.effective_price,
    cr.offer_price,
    cr.regular_price,
    cr.discount_percent,
    cr.price_verified_at,
    cr.candidate_updated_at,
    cr.is_demo
  from candidate_rows cr
  join matched_products mp on mp.id = cr.product_id
  order by
    cr.product_id,
    cr.effective_price asc,
    cr.is_offer desc,
    cr.display_order asc,
    cr.branch_emirate asc nulls last,
    cr.branch_id nulls last,
    cr.supermarket_id asc
),
final_products as (
  select
    mp.id as product_id,
    mp.slug as product_slug,
    mp.name_en,
    mp.name_ar,
    mp.brand,
    mp.barcode,
    mp.unit,
    mp.quantity,
    mp.image_url,
    mp.category_id,
    mp.category_slug,
    mp.category_name_en,
    mp.category_name_ar,
    br.supermarket_id,
    s.slug as supermarket_slug,
    s.name_en as supermarket_name_en,
    s.name_ar as supermarket_name_ar,
    br.branch_id,
    b.name_en as branch_name_en,
    b.name_ar as branch_name_ar,
    b.emirate as branch_emirate,
    br.effective_price as lowest_price,
    case when br.is_offer then br.offer_price else null end as offer_price,
    case when br.is_offer then br.regular_price else null end as regular_price,
    case when br.is_offer then br.discount_percent else null end as discount_percent,
    br.is_offer,
    br.price_verified_at,
    greatest(mp.updated_at, coalesce(br.candidate_updated_at, mp.updated_at)) as last_updated,
    case
      when mp.unit in ('g', 'kg') then
        round(
          br.effective_price /
          (case when mp.unit = 'g' then mp.quantity / 1000 else mp.quantity end),
          4
        )
      when mp.unit in ('ml', 'l') then
        round(
          br.effective_price /
          (case when mp.unit = 'ml' then mp.quantity / 1000 else mp.quantity end),
          4
        )
      else round(br.effective_price / mp.quantity, 4)
    end as unit_price,
    case
      when mp.unit in ('g', 'kg') then 'kg'
      when mp.unit in ('ml', 'l') then 'l'
      else 'item'
    end as unit_price_basis,
    (
      select count(distinct cr2.supermarket_id)::integer
      from candidate_rows cr2
      where cr2.product_id = mp.id
    ) as store_count,
    br.is_demo,
    case
      when mp.tsq is null then 0::real
      else
        ts_rank(
          private.product_search_vector(mp.name_en, mp.name_ar, mp.brand, mp.barcode),
          mp.tsq
        )
        + case
            when mp.category_name_en is not null
              and private.category_search_vector(mp.category_name_en, coalesce(mp.category_name_ar, '')) @@ mp.tsq
              then 0.25::real
            else 0::real
          end
        + case
            when exists (
              select 1
              from candidate_rows cr3
              join public.supermarkets cs3 on cs3.id = cr3.supermarket_id
              left join public.branches cb3 on cb3.id = cr3.branch_id
              where cr3.product_id = mp.id
                and (
                  to_tsvector('simple', private.normalize_search_text(coalesce(cs3.name_en, '') || ' ' || coalesce(cs3.name_ar, ''))) @@ mp.tsq
                  or (
                    cb3.id is not null
                    and to_tsvector('simple', private.normalize_search_text(coalesce(cb3.name_en, '') || ' ' || coalesce(cb3.name_ar, ''))) @@ mp.tsq
                  )
                )
            )
              then 0.1::real
            else 0::real
          end
    end as relevance
  from matched_products mp
  join best_rows br on br.product_id = mp.id
  join public.supermarkets s on s.id = br.supermarket_id
  left join public.branches b on b.id = br.branch_id
  cross join params pr
  where (pr.min_price is null or br.effective_price >= pr.min_price)
    and (pr.max_price is null or br.effective_price <= pr.max_price)
    and (
      pr.offer_filter is null
      or (
        pr.offer_filter = 'with'
        and exists (
          select 1
          from candidate_rows oc
          where oc.product_id = mp.id and oc.is_offer
        )
      )
      or (
        pr.offer_filter = 'without'
        and not exists (
          select 1
          from candidate_rows oc
          where oc.product_id = mp.id and oc.is_offer
        )
      )
    )
)
select
  fp.product_id,
  fp.product_slug,
  fp.name_en,
  fp.name_ar,
  fp.brand,
  fp.barcode,
  fp.unit,
  fp.quantity,
  fp.image_url,
  fp.category_id,
  fp.category_slug,
  fp.category_name_en,
  fp.category_name_ar,
  fp.supermarket_id,
  fp.supermarket_slug,
  fp.supermarket_name_en,
  fp.supermarket_name_ar,
  fp.branch_id,
  fp.branch_name_en,
  fp.branch_name_ar,
  fp.branch_emirate,
  fp.lowest_price,
  fp.offer_price,
  fp.regular_price,
  fp.discount_percent,
  fp.is_offer,
  fp.price_verified_at,
  fp.last_updated,
  fp.unit_price,
  fp.unit_price_basis,
  fp.store_count,
  fp.is_demo,
  fp.relevance as rank,
  count(*) over () as total_count
from final_products fp
cross join params pr
order by
  case when pr.sort_key = 'lowest_price' then fp.lowest_price end asc nulls last,
  case when pr.sort_key = 'highest_price' then fp.lowest_price end desc nulls last,
  case when pr.sort_key = 'largest_discount' then coalesce(fp.discount_percent, 0) end desc nulls last,
  case when pr.sort_key = 'recently_updated' then fp.last_updated end desc nulls last,
  case when pr.sort_key = 'relevance' then fp.relevance end desc nulls last,
  case when pr.sort_key = 'relevance' then fp.is_offer end desc nulls last,
  fp.name_en asc,
  fp.product_id asc
limit (select limit_value from params)
offset (select offset_value from params);
$$;

comment on function public.search_catalog_products(
  text, text, text, text, text, text, numeric, numeric, text, text, integer, integer
) is
  'Searches active products by names, brand, barcode, category, and supermarket. Returns the lowest current price per product and normalized unit price. Respects caller RLS.';

revoke all on function public.search_catalog_products(
  text, text, text, text, text, text, numeric, numeric, text, text, integer, integer
) from public;

grant execute on function public.search_catalog_products(
  text, text, text, text, text, text, numeric, numeric, text, text, integer, integer
) to anon, authenticated, service_role;
