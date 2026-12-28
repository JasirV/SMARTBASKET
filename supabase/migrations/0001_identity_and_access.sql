-- =============================================================================
-- SmartBasket UAE - 0001 Identity and access
-- Modules: Users (profiles), Roles, Permissions
-- Creates: private helpers, profiles, roles, permissions, role_permissions,
--          user_roles, and Row Level Security policies.
-- =============================================================================

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Functions created later in the private schema are callable by the API roles.
-- The private schema is not exposed to PostgREST, so these functions are not
-- available as remote RPC endpoints.
alter default privileges in schema private
  grant execute on functions to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Generic helper: sets updated_at on row updates
-- -----------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function private.set_updated_at() is 'Before-update trigger that sets updated_at to now().';

-- -----------------------------------------------------------------------------
-- 1. Users: profiles (one row per Supabase auth user)
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  preferred_locale text not null default 'en',
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (full_name is null or char_length(full_name) <= 120),
  constraint profiles_preferred_locale_check check (preferred_locale in ('en', 'ar')),
  constraint profiles_phone_length check (phone is null or char_length(phone) <= 32)
);

comment on table public.profiles is
  'Users module: public profile data for each Supabase auth user. Role assignments live in user_roles.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Roles
-- -----------------------------------------------------------------------------

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint roles_name_key unique (name),
  constraint roles_name_format check (name ~ '^[a-z][a-z0-9_]{1,39}$'),
  constraint roles_description_length check (description is null or char_length(description) <= 300)
);

comment on table public.roles is 'Roles module: named roles such as customer, catalog_manager, data_importer, admin.';

create trigger roles_set_updated_at
  before update on public.roles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Permissions
-- -----------------------------------------------------------------------------

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint permissions_code_key unique (code),
  constraint permissions_code_format check (code ~ '^[a-z][a-z0-9_.]{1,59}$'),
  constraint permissions_description_length check (description is null or char_length(description) <= 300)
);

comment on table public.permissions is 'Permissions module: permission codes checked by RLS policies, for example catalog.write.';

create trigger permissions_set_updated_at
  before update on public.permissions
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Role permissions (many-to-many between roles and permissions)
-- -----------------------------------------------------------------------------

create table public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission_id uuid not null references public.permissions (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);

comment on table public.role_permissions is 'Maps roles to permissions.';

create index role_permissions_permission_id_idx on public.role_permissions (permission_id);

-- -----------------------------------------------------------------------------
-- User roles (assigns roles to user profiles)
-- -----------------------------------------------------------------------------

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role_id uuid not null references public.roles (id) on delete restrict,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references public.profiles (id) on delete set null,
  primary key (user_id, role_id)
);

comment on table public.user_roles is 'Assigns roles to users. A user can hold several roles.';

create index user_roles_role_id_idx on public.user_roles (role_id);
create index user_roles_assigned_by_idx on public.user_roles (assigned_by);

-- -----------------------------------------------------------------------------
-- Access helpers (created after the tables they read)
-- -----------------------------------------------------------------------------

-- True when the current auth user is active and holds the permission through
-- any assigned role. Security definer avoids recursive RLS checks on RBAC tables.
create or replace function private.current_user_has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions p on p.id = rp.permission_id
    join public.profiles pr on pr.id = ur.user_id
    where ur.user_id = auth.uid()
      and pr.is_active
      and p.code = p_permission
  );
$$;

comment on function private.current_user_has_permission(text) is
  'Returns true when auth.uid() is an active user with the given permission code.';

revoke all on function private.current_user_has_permission(text) from public;
grant execute on function private.current_user_has_permission(text) to authenticated, service_role;

-- Creates a profile row after Supabase Auth inserts a new user.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, preferred_locale)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), ''),
    case
      when new.raw_user_meta_data ->> 'preferred_locale' = 'ar' then 'ar'
      else 'en'
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

comment on function private.handle_new_user() is
  'After-insert trigger on auth.users that creates the matching profile row.';

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Row Level Security: profiles
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "User managers can read all profiles"
  on public.profiles for select
  to authenticated
  using (private.current_user_has_permission('users.manage'));

create policy "User managers can update all profiles"
  on public.profiles for update
  to authenticated
  using (private.current_user_has_permission('users.manage'))
  with check (private.current_user_has_permission('users.manage'));

revoke all on table public.profiles from anon, authenticated;
-- Column-level grants stop a user from changing is_active on their own profile.
-- User managers change is_active through the server-side service-role client.
grant select on table public.profiles to authenticated;
grant update (full_name, preferred_locale, phone, avatar_url) on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

-- -----------------------------------------------------------------------------
-- Row Level Security: roles, permissions, role_permissions, user_roles
-- -----------------------------------------------------------------------------

alter table public.roles enable row level security;

create policy "Authenticated users can read roles"
  on public.roles for select
  to authenticated
  using (true);

create policy "User managers can manage roles"
  on public.roles for all
  to authenticated
  using (private.current_user_has_permission('users.manage'))
  with check (private.current_user_has_permission('users.manage'));

revoke all on table public.roles from anon, authenticated;
grant select, insert, update, delete on table public.roles to authenticated;
grant all on table public.roles to service_role;

alter table public.permissions enable row level security;

create policy "Authenticated users can read permissions"
  on public.permissions for select
  to authenticated
  using (true);

create policy "User managers can manage permissions"
  on public.permissions for all
  to authenticated
  using (private.current_user_has_permission('users.manage'))
  with check (private.current_user_has_permission('users.manage'));

revoke all on table public.permissions from anon, authenticated;
grant select, insert, update, delete on table public.permissions to authenticated;
grant all on table public.permissions to service_role;

alter table public.role_permissions enable row level security;

create policy "Authenticated users can read role permissions"
  on public.role_permissions for select
  to authenticated
  using (true);

create policy "User managers can manage role permissions"
  on public.role_permissions for all
  to authenticated
  using (private.current_user_has_permission('users.manage'))
  with check (private.current_user_has_permission('users.manage'));

revoke all on table public.role_permissions from anon, authenticated;
grant select, insert, update, delete on table public.role_permissions to authenticated;
grant all on table public.role_permissions to service_role;

alter table public.user_roles enable row level security;

create policy "Users can read their own role assignments"
  on public.user_roles for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "User managers can read all role assignments"
  on public.user_roles for select
  to authenticated
  using (private.current_user_has_permission('users.manage'));

create policy "User managers can manage role assignments"
  on public.user_roles for all
  to authenticated
  using (private.current_user_has_permission('users.manage'))
  with check (private.current_user_has_permission('users.manage'));

revoke all on table public.user_roles from anon, authenticated;
grant select, insert, update, delete on table public.user_roles to authenticated;
grant all on table public.user_roles to service_role;
