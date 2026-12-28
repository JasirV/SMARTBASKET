-- =============================================================================
-- SmartBasket UAE - 0004 Pricing
-- Modules: Product prices (current shelf price), Price history (append-only log)
-- Currency is always AED.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 8. Product prices (current price record per product and store scope)
-- branch_id NULL means the price applies to every branch of the supermarket.
-- -----------------------------------------------------------------------------

create table public.product_prices (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  supermarket_id uuid not null references public.supermarkets (id) on delete cascade,
  branch_id uuid,
  price numeric(10, 2) not null,
  currency text not null default 'AED',
  is_in_stock boolean not null default true,
  source_id uuid references public.data_sources (id) on delete set null,
  source_url text,
  price_verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_prices_price_check check (price >= 0),
  constraint product_prices_currency_check check (currency = 'AED'),
  constraint product_prices_source_url_format check (source_url is null or source_url ~ '^https?://'),
  -- One current price per product, supermarket, and branch (NULL branch = chain-wide).
  constraint product_prices_scope_key unique nulls not distinct (product_id, supermarket_id, branch_id),
  -- A branch price must belong to the same supermarket as the price row.
  constraint product_prices_branch_supermarket_fk
    foreign key (branch_id, supermarket_id)
    references public.branches (id, supermarket_id)
    on delete set null (branch_id)
);

comment on table public.product_prices is
  'Current price of a product at a supermarket or branch. Every change is copied to price_history by trigger.';
comment on column public.product_prices.price_verified_at is
  'When a person or trusted job last verified this price. NULL means not verified.';
comment on column public.product_prices.branch_id is
  'NULL means the price applies to all branches of the supermarket.';

create index product_prices_product_id_idx on public.product_prices (product_id);
create index product_prices_supermarket_id_idx on public.product_prices (supermarket_id);
create index product_prices_branch_supermarket_idx on public.product_prices (branch_id, supermarket_id);
create index product_prices_verified_at_idx on public.product_prices (price_verified_at);
create index product_prices_source_id_idx on public.product_prices (source_id);

create trigger product_prices_set_updated_at
  before update on public.product_prices
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. Price history (append-only)
-- -----------------------------------------------------------------------------

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_price_id uuid,
  product_id uuid not null references public.products (id) on delete restrict,
  supermarket_id uuid not null references public.supermarkets (id) on delete restrict,
  branch_id uuid references public.branches (id) on delete restrict,
  price numeric(10, 2) not null,
  currency text not null default 'AED',
  is_in_stock boolean not null default true,
  source_id uuid,
  change_type text not null default 'created',
  recorded_at timestamptz not null default now(),
  price_verified_at timestamptz,
  constraint price_history_price_check check (price >= 0),
  constraint price_history_currency_check check (currency = 'AED'),
  constraint price_history_change_type_check check (change_type in ('created', 'updated'))
);

comment on table public.price_history is
  'Append-only history of product price records. Rows are added by trigger or trusted jobs and cannot change or be deleted.';
comment on column public.price_history.product_price_id is
  'Loose reference to the product_prices row. No foreign key so history stays immutable if the price row is removed.';
comment on column public.price_history.source_id is
  'Loose reference to data_sources. No foreign key so history stays immutable if a source is removed.';

create index price_history_product_recorded_idx on public.price_history (product_id, recorded_at desc);
create index price_history_product_price_id_idx on public.price_history (product_price_id);
create index price_history_supermarket_product_idx on public.price_history (supermarket_id, product_id);
create index price_history_recorded_at_idx on public.price_history (recorded_at desc);

-- Blocks UPDATE and DELETE so history can only grow.
create or replace function private.prevent_price_history_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'price_history is append-only; % is not allowed', tg_op
    using errcode = 'P0001';
end;
$$;

comment on function private.prevent_price_history_change() is
  'Raises an error for any UPDATE or DELETE on price_history.';

create trigger price_history_append_only
  before update or delete on public.price_history
  for each row execute function private.prevent_price_history_change();

-- Copies every new or changed price record into price_history.
create or replace function private.record_price_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.price_history (
      product_price_id, product_id, supermarket_id, branch_id,
      price, currency, is_in_stock, source_id, change_type, recorded_at, price_verified_at
    )
    values (
      new.id, new.product_id, new.supermarket_id, new.branch_id,
      new.price, new.currency, new.is_in_stock, new.source_id, 'created', now(), new.price_verified_at
    );
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.price is distinct from old.price
      or new.currency is distinct from old.currency
      or new.is_in_stock is distinct from old.is_in_stock
      or new.product_id is distinct from old.product_id
      or new.supermarket_id is distinct from old.supermarket_id
      or new.branch_id is distinct from old.branch_id
      or new.price_verified_at is distinct from old.price_verified_at
    then
      insert into public.price_history (
        product_price_id, product_id, supermarket_id, branch_id,
        price, currency, is_in_stock, source_id, change_type, recorded_at, price_verified_at
      )
      values (
        new.id, new.product_id, new.supermarket_id, new.branch_id,
        new.price, new.currency, new.is_in_stock, new.source_id, 'updated', now(), new.price_verified_at
      );
    end if;
    return new;
  end if;

  return new;
end;
$$;

comment on function private.record_price_history() is
  'After-insert/update trigger on product_prices that appends a snapshot to price_history.';

create trigger product_prices_record_history
  after insert or update on public.product_prices
  for each row execute function private.record_price_history();

-- RLS for pricing tables.
alter table public.product_prices enable row level security;

create policy "Product prices are publicly readable"
  on public.product_prices for select
  to anon, authenticated
  using (true);

create policy "Catalog writers can manage product prices"
  on public.product_prices for all
  to authenticated
  using (private.current_user_has_permission('catalog.write'))
  with check (private.current_user_has_permission('catalog.write'));

revoke all on table public.product_prices from anon, authenticated;
grant select on table public.product_prices to anon, authenticated;
grant insert, update, delete on table public.product_prices to authenticated;
grant all on table public.product_prices to service_role;

alter table public.price_history enable row level security;

create policy "Price history is publicly readable"
  on public.price_history for select
  to anon, authenticated
  using (true);

-- No INSERT, UPDATE, or DELETE policy: rows are written by trigger or by
-- trusted server jobs that use the service-role key.
revoke all on table public.price_history from anon, authenticated;
grant select on table public.price_history to anon, authenticated;
grant all on table public.price_history to service_role;
