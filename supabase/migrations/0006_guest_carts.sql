-- =============================================================================
-- SmartBasket UAE - 0006 Guest carts
-- Modules: Guest carts, Cart items
-- Guest carts work without login. The cart token is a secret held by the
-- browser. These tables are not readable or writable with the anon or
-- authenticated API keys: server API routes use the service-role client and
-- check the cart token before they touch a cart. No RLS policies are added on
-- purpose, so every direct API request is denied.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 13. Guest carts
-- -----------------------------------------------------------------------------

create table public.guest_carts (
  id uuid primary key default gen_random_uuid(),
  token uuid not null default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  status text not null default 'active',
  currency text not null default 'AED',
  expires_at timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guest_carts_token_key unique (token),
  constraint guest_carts_status_check check (status in ('active', 'converted', 'abandoned', 'expired')),
  constraint guest_carts_currency_check check (currency = 'AED'),
  constraint guest_carts_expiry_check check (expires_at > created_at)
);

comment on table public.guest_carts is
  'Temporary baskets without login. Server-only access. token is the secret cart key. user_id is set when a guest signs in.';
comment on column public.guest_carts.user_id is
  'Optional profile link after the guest signs in. NULL for anonymous guests.';

create index guest_carts_user_id_idx on public.guest_carts (user_id) where user_id is not null;
create index guest_carts_status_idx on public.guest_carts (status);
create index guest_carts_expires_at_idx on public.guest_carts (expires_at);

create trigger guest_carts_set_updated_at
  before update on public.guest_carts
  for each row execute function private.set_updated_at();

alter table public.guest_carts enable row level security;

revoke all on table public.guest_carts from anon, authenticated;
grant all on table public.guest_carts to service_role;

-- -----------------------------------------------------------------------------
-- 14. Cart items
-- -----------------------------------------------------------------------------

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.guest_carts (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  quantity integer not null default 1,
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_items_quantity_check check (quantity between 1 and 999),
  constraint cart_items_cart_product_key unique (cart_id, product_id)
);

comment on table public.cart_items is
  'Products inside a guest cart. Server-only access through the service-role client.';

create index cart_items_product_id_idx on public.cart_items (product_id);

create trigger cart_items_set_updated_at
  before update on public.cart_items
  for each row execute function private.set_updated_at();

alter table public.cart_items enable row level security;

revoke all on table public.cart_items from anon, authenticated;
grant all on table public.cart_items to service_role;
