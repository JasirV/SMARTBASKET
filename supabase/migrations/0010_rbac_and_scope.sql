-- =============================================================================
-- SmartBasket UAE - 0010 RBAC roles, permissions, and supermarket scope
-- =============================================================================
-- User types:
--   guest                (no account, no role; public read access only)
--   customer             registered shopper, no staff permissions
--   supermarket_manager  scoped to assigned supermarkets
--   content_editor       products, offers, flyers
--   data_analyst         reports and comparison statistics
--   admin                catalog, stores, imports, users, roles within own permissions
--   super_admin          full access, including system roles and Super Admins
--
-- This migration adds:
--   - supermarket_managers (which supermarkets a manager controls)
--   - granular permissions and the role/permission map
--   - server-side helper functions used by RLS and API routes
--   - atomic RPCs for role, scope, and active-status changes
--   - guard triggers that block privilege escalation
--   - audit trigger for supermarket_managers
--
-- RLS policies are replaced in 0011_rbac_policies.sql.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Supermarket manager assignments (cross-supermarket isolation)
-- -----------------------------------------------------------------------------

create table public.supermarket_managers (
  user_id uuid not null references public.profiles (id) on delete cascade,
  supermarket_id uuid not null references public.supermarkets (id) on delete cascade,
  assigned_by uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (user_id, supermarket_id)
);

comment on table public.supermarket_managers is
  'Assigns a supermarket manager (role supermarket_manager) to the supermarkets they may manage.';

create index supermarket_managers_supermarket_id_idx
  on public.supermarket_managers (supermarket_id);
create index supermarket_managers_assigned_by_idx
  on public.supermarket_managers (assigned_by);

-- -----------------------------------------------------------------------------
-- 2. Granular permissions
-- -----------------------------------------------------------------------------

insert into public.permissions (code, description)
values
  ('supermarkets.manage', 'Manage supermarkets and branches. Supermarket managers are limited to assigned supermarkets.'),
  ('products.manage', 'Manage products. Supermarket managers are limited to products at assigned supermarkets.'),
  ('prices.manage', 'Create, update, and delete product prices.'),
  ('offers.manage', 'Create, update, and delete offers.'),
  ('flyers.manage', 'Create, update, and delete flyers and flyer pages.'),
  ('stores.manage', 'Manage store maps, sections, product locations, and navigation.'),
  ('imports.manage', 'Manage data sources and data import jobs.'),
  ('users.manage', 'Manage user profiles and supermarket manager assignments.'),
  ('roles.manage', 'Create custom roles and assign roles within own permissions.'),
  ('audit.read', 'Read audit logs.'),
  ('reports.read', 'Read reports and price comparison statistics.')
on conflict (code) do update set description = excluded.description;

-- -----------------------------------------------------------------------------
-- 3. Roles
-- -----------------------------------------------------------------------------

insert into public.roles (name, description, is_system)
values
  ('customer', 'Registered shopper. No staff permissions.', true),
  ('supermarket_manager', 'Manages assigned supermarkets, their branches, prices, offers, and products at those supermarkets.', true),
  ('content_editor', 'Creates and updates flyers, products, and offer content.', true),
  ('data_analyst', 'Reads reports and views price comparison statistics.', true),
  ('admin', 'Manages catalog, stores, flyers, offers, imports, users, and roles within own permissions.', true),
  ('super_admin', 'Full administrative access, including system roles and Super Admin management.', true)
on conflict (name) do update
  set description = excluded.description,
      is_system = true;

-- -----------------------------------------------------------------------------
-- 4. Move legacy role assignments, then remove the old roles
--    catalog_manager -> content_editor, data_importer -> admin
-- -----------------------------------------------------------------------------

insert into public.user_roles (user_id, role_id)
select ur.user_id, r_new.id
from public.user_roles ur
join public.roles r_old on r_old.id = ur.role_id and r_old.name = 'catalog_manager'
cross join public.roles r_new
where r_new.name = 'content_editor'
on conflict (user_id, role_id) do nothing;

insert into public.user_roles (user_id, role_id)
select ur.user_id, r_new.id
from public.user_roles ur
join public.roles r_old on r_old.id = ur.role_id and r_old.name = 'data_importer'
cross join public.roles r_new
where r_new.name = 'admin'
on conflict (user_id, role_id) do nothing;

delete from public.user_roles
where role_id in (
  select id from public.roles where name in ('catalog_manager', 'data_importer')
);

delete from public.roles where name in ('catalog_manager', 'data_importer');

-- -----------------------------------------------------------------------------
-- 5. Rebuild system role permissions
-- -----------------------------------------------------------------------------

delete from public.role_permissions rp
using public.roles r
where rp.role_id = r.id and r.is_system;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p
  on r.name = 'super_admin'
  or (
    r.name = 'admin'
    and p.code in (
      'supermarkets.manage', 'products.manage', 'prices.manage', 'offers.manage',
      'flyers.manage', 'stores.manage', 'imports.manage', 'users.manage',
      'roles.manage', 'audit.read', 'reports.read'
    )
  )
  or (
    r.name = 'content_editor'
    and p.code in ('products.manage', 'offers.manage', 'flyers.manage')
  )
  or (r.name = 'data_analyst' and p.code = 'reports.read')
  or (
    r.name = 'supermarket_manager'
    and p.code in (
      'supermarkets.manage', 'products.manage', 'prices.manage',
      'offers.manage', 'stores.manage'
    )
  )
on conflict (role_id, permission_id) do nothing;

-- Remove legacy permission codes after policies that used them are replaced.
delete from public.role_permissions rp
using public.permissions p
where rp.permission_id = p.id and p.code in ('catalog.write', 'imports.write');

delete from public.permissions where code in ('catalog.write', 'imports.write');

-- -----------------------------------------------------------------------------
-- 6. Access helpers (security definer, not exposed through the API)
-- -----------------------------------------------------------------------------

-- True when the user is active and holds the permission through any role.
create or replace function private.user_has_permission(p_user_id uuid, p_permission text)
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
    where ur.user_id = p_user_id
      and pr.is_active
      and p.code = p_permission
  );
$$;

-- Existing helper, now backed by user_has_permission.
create or replace function private.current_user_has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.user_has_permission(auth.uid(), p_permission);
$$;

-- True when the user is active and holds the named role.
create or replace function private.user_has_role(p_user_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles pr on pr.id = ur.user_id
    where ur.user_id = p_user_id
      and pr.is_active
      and r.name = p_role
  );
$$;

create or replace function private.current_user_has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.user_has_role(auth.uid(), p_role);
$$;

create or replace function private.current_user_has_role_any(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from unnest(p_roles) as requested(role_name)
    where private.user_has_role(auth.uid(), requested.role_name)
  );
$$;

create or replace function private.current_user_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.user_has_role(auth.uid(), 'super_admin');
$$;

create or replace function private.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_role_any(array['admin', 'super_admin']);
$$;

-- True when the current user is an active manager assigned to this supermarket.
create or replace function private.current_user_manages_supermarket(p_supermarket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.supermarket_managers sm
    join public.profiles pr on pr.id = sm.user_id
    where sm.user_id = auth.uid()
      and sm.supermarket_id = p_supermarket_id
      and pr.is_active
  );
$$;

-- Supermarket and branch management: admins globally, managers only when assigned.
create or replace function private.current_user_can_manage_supermarket(p_supermarket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('supermarkets.manage')
    and (
      private.current_user_is_admin()
      or private.current_user_manages_supermarket(p_supermarket_id)
    );
$$;

create or replace function private.current_user_can_manage_price(p_supermarket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('prices.manage')
    and (
      private.current_user_is_admin()
      or private.current_user_manages_supermarket(p_supermarket_id)
    );
$$;

-- Content editors, admins, and super admins manage offers for any supermarket.
-- Supermarket managers manage offers only for assigned supermarkets.
create or replace function private.current_user_can_manage_offer(p_supermarket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('offers.manage')
    and (
      private.current_user_has_role_any(array['content_editor', 'admin', 'super_admin'])
      or private.current_user_manages_supermarket(p_supermarket_id)
    );
$$;

-- Global product and category management (content editors, admins, super admins).
create or replace function private.current_user_can_manage_product_global()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('products.manage')
    and private.current_user_has_role_any(array['content_editor', 'admin', 'super_admin']);
$$;

-- Product management: global managers, or a supermarket manager for a product
-- that has a price or offer at one of the assigned supermarkets.
create or replace function private.current_user_can_manage_product(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('products.manage')
    and (
      private.current_user_has_role_any(array['content_editor', 'admin', 'super_admin'])
      or exists (
        select 1
        from public.product_prices pp
        where pp.product_id = p_product_id
          and private.current_user_manages_supermarket(pp.supermarket_id)
      )
      or exists (
        select 1
        from public.offers o
        where o.product_id = p_product_id
          and private.current_user_manages_supermarket(o.supermarket_id)
      )
    );
$$;

-- Store navigation scope for a branch, a store map, or a section.
create or replace function private.current_user_can_manage_store_branch(p_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('stores.manage')
    and (
      private.current_user_is_admin()
      or exists (
        select 1
        from public.branches b
        where b.id = p_branch_id
          and private.current_user_manages_supermarket(b.supermarket_id)
      )
    );
$$;

create or replace function private.current_user_can_manage_store_map(p_store_map_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('stores.manage')
    and (
      private.current_user_is_admin()
      or exists (
        select 1
        from public.store_maps sm
        join public.branches b on b.id = sm.branch_id
        where sm.id = p_store_map_id
          and private.current_user_manages_supermarket(b.supermarket_id)
      )
    );
$$;

create or replace function private.current_user_can_manage_section(p_section_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_permission('stores.manage')
    and (
      private.current_user_is_admin()
      or exists (
        select 1
        from public.store_sections ss
        join public.store_maps sm on sm.id = ss.store_map_id
        join public.branches b on b.id = sm.branch_id
        where ss.id = p_section_id
          and private.current_user_manages_supermarket(b.supermarket_id)
      )
    );
$$;

-- True when every permission of the role is held by the actor.
create or replace function private.role_permissions_subset_of_actor(p_role_id uuid, p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.role_permissions rp
    join public.permissions p on p.id = rp.permission_id
    where rp.role_id = p_role_id
      and not private.user_has_permission(p_actor_id, p.code)
  );
$$;

-- True when every permission held by the target user is also held by the actor.
create or replace function private.user_permissions_subset_of_actor(p_user_id uuid, p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions p on p.id = rp.permission_id
    where ur.user_id = p_user_id
      and not private.user_has_permission(p_actor_id, p.code)
  );
$$;

-- -----------------------------------------------------------------------------
-- 7. New users get the customer role. Role claims in sign-up metadata are ignored.
-- -----------------------------------------------------------------------------

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_role_id uuid;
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

  -- Always assign the customer role only. Never read a role from user metadata.
  select id into v_customer_role_id from public.roles where name = 'customer';
  if v_customer_role_id is not null then
    insert into public.user_roles (user_id, role_id)
    values (new.id, v_customer_role_id)
    on conflict (user_id, role_id) do nothing;
  end if;

  return new;
end;
$$;

comment on function private.handle_new_user() is
  'After-insert trigger on auth.users. Creates the profile and assigns only the customer role.';

-- Profiles that exist with no role at all become customers.
insert into public.user_roles (user_id, role_id)
select pr.id, r.id
from public.profiles pr
cross join public.roles r
where r.name = 'customer'
  and not exists (
    select 1 from public.user_roles ur where ur.user_id = pr.id
  )
on conflict (user_id, role_id) do nothing;

-- -----------------------------------------------------------------------------
-- 8. Audit trigger: also build a key for composite-key tables
-- -----------------------------------------------------------------------------

create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_actor_type text;
  v_action text := lower(tg_op);
  v_table text := tg_table_name;
  v_pk text;
  v_old jsonb;
  v_new jsonb;
begin
  begin
    v_actor := auth.uid();
  exception when others then
    v_actor := null;
  end;

  if v_actor is not null then
    v_actor_type := 'user';
  else
    v_actor_type := 'system';
  end if;

  if tg_op = 'DELETE' then
    v_old := to_jsonb(old);
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
  else
    v_new := to_jsonb(new);
  end if;

  v_pk := coalesce(v_new ->> 'id', v_old ->> 'id');

  -- Composite-key tables without an id column.
  if v_pk is null then
    if v_table in ('user_roles', 'supermarket_managers') then
      v_pk := nullif(
        concat_ws(
          ':',
          coalesce(v_new ->> 'user_id', v_old ->> 'user_id'),
          coalesce(v_new ->> 'role_id', v_old ->> 'role_id'),
          coalesce(v_new ->> 'supermarket_id', v_old ->> 'supermarket_id')
        ),
        ''
      );
    else
      v_pk := nullif(
        concat_ws(
          ':',
          coalesce(v_new ->> 'role_id', v_old ->> 'role_id'),
          coalesce(v_new ->> 'permission_id', v_old ->> 'permission_id')
        ),
        ''
      );
    end if;
  end if;

  insert into public.audit_logs (
    actor_user_id, actor_type, action, table_name, record_pk, old_data, new_data
  )
  values (v_actor, v_actor_type, v_action, v_table, v_pk, v_old, v_new);

  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. Administrative RPCs (atomic, server-checked, usable with the user session)
-- -----------------------------------------------------------------------------

-- Replace all role assignments for a user.
create or replace function public.admin_set_user_roles(p_user_id uuid, p_role_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_super boolean;
  v_role_id uuid;
  v_super_role_id uuid;
  v_active_super_count integer;
begin
  if v_actor is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if not private.current_user_has_permission('roles.manage') then
    raise exception 'You do not have permission to manage roles.' using errcode = '42501';
  end if;

  if p_user_id = v_actor then
    raise exception 'You cannot change your own roles.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;

  p_role_ids := coalesce(p_role_ids, array[]::uuid[]);
  v_actor_super := private.current_user_is_super_admin();

  if exists (
    select 1
    from unnest(p_role_ids) as requested(role_id)
    left join public.roles r on r.id = requested.role_id
    where r.id is null
  ) then
    raise exception 'One or more roles do not exist.' using errcode = '22023';
  end if;

  select id into v_super_role_id from public.roles where name = 'super_admin';

  if not v_actor_super then
    if v_super_role_id is not null and v_super_role_id = any (p_role_ids) then
      raise exception 'Only a Super Admin can assign the Super Admin role.' using errcode = '42501';
    end if;
    if private.user_has_role(p_user_id, 'super_admin') then
      raise exception 'Only a Super Admin can change a Super Admin.' using errcode = '42501';
    end if;
    if not private.user_permissions_subset_of_actor(p_user_id, v_actor) then
      raise exception 'You cannot change roles of a user with permissions you do not hold.' using errcode = '42501';
    end if;
    for v_role_id in
      select distinct requested.role_id from unnest(p_role_ids) as requested(role_id)
    loop
      if not private.role_permissions_subset_of_actor(v_role_id, v_actor) then
        raise exception 'You cannot assign a role with permissions you do not hold.' using errcode = '42501';
      end if;
    end loop;
  end if;

  -- Protect the last active Super Admin.
  if v_super_role_id is not null
    and private.user_has_role(p_user_id, 'super_admin')
    and not (v_super_role_id = any (p_role_ids))
  then
    select count(distinct ur.user_id) into v_active_super_count
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles pr on pr.id = ur.user_id
    where r.name = 'super_admin' and pr.is_active;

    if v_active_super_count <= 1 then
      raise exception 'The last Super Admin cannot lose the Super Admin role.' using errcode = '42501';
    end if;
  end if;

  delete from public.user_roles ur
  where ur.user_id = p_user_id
    and not (ur.role_id = any (p_role_ids));

  insert into public.user_roles (user_id, role_id, assigned_by)
  select p_user_id, requested.role_id, v_actor
  from unnest(p_role_ids) as requested(role_id)
  on conflict (user_id, role_id) do nothing;
end;
$$;

comment on function public.admin_set_user_roles(uuid, uuid[]) is
  'Replaces role assignments for a user. Checks roles.manage, permission subsets, Super Admin rules, and self-change.';

revoke all on function public.admin_set_user_roles(uuid, uuid[]) from public;
revoke all on function public.admin_set_user_roles(uuid, uuid[]) from anon;
grant execute on function public.admin_set_user_roles(uuid, uuid[]) to authenticated, service_role;

-- Replace the supermarkets assigned to a supermarket manager.
create or replace function public.admin_set_manager_supermarkets(p_user_id uuid, p_supermarket_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if not private.current_user_has_permission('users.manage') then
    raise exception 'You do not have permission to manage supermarket assignments.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;

  p_supermarket_ids := coalesce(p_supermarket_ids, array[]::uuid[]);

  if exists (
    select 1
    from unnest(p_supermarket_ids) as requested(supermarket_id)
    left join public.supermarkets s on s.id = requested.supermarket_id
    where s.id is null
  ) then
    raise exception 'One or more supermarkets do not exist.' using errcode = '22023';
  end if;

  delete from public.supermarket_managers sm
  where sm.user_id = p_user_id
    and not (sm.supermarket_id = any (p_supermarket_ids));

  insert into public.supermarket_managers (user_id, supermarket_id, assigned_by)
  select p_user_id, requested.supermarket_id, v_actor
  from unnest(p_supermarket_ids) as requested(supermarket_id)
  on conflict (user_id, supermarket_id) do nothing;
end;
$$;

comment on function public.admin_set_manager_supermarkets(uuid, uuid[]) is
  'Replaces supermarket manager assignments. Requires users.manage.';

revoke all on function public.admin_set_manager_supermarkets(uuid, uuid[]) from public;
revoke all on function public.admin_set_manager_supermarkets(uuid, uuid[]) from anon;
grant execute on function public.admin_set_manager_supermarkets(uuid, uuid[]) to authenticated, service_role;

-- Activate or deactivate a user profile.
create or replace function public.admin_set_user_active(p_user_id uuid, p_is_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_super boolean;
  v_active_super_count integer;
begin
  if v_actor is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if not private.current_user_has_permission('users.manage') then
    raise exception 'You do not have permission to manage users.' using errcode = '42501';
  end if;

  if p_user_id = v_actor then
    raise exception 'You cannot change your own active status.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;

  v_actor_super := private.current_user_is_super_admin();

  if not v_actor_super and private.user_has_role(p_user_id, 'super_admin') then
    raise exception 'Only a Super Admin can change a Super Admin.' using errcode = '42501';
  end if;

  if not p_is_active and private.user_has_role(p_user_id, 'super_admin') then
    select count(distinct ur.user_id) into v_active_super_count
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles pr on pr.id = ur.user_id
    where r.name = 'super_admin' and pr.is_active;

    if v_active_super_count <= 1 then
      raise exception 'The last Super Admin cannot be deactivated.' using errcode = '42501';
    end if;
  end if;

  update public.profiles set is_active = p_is_active where id = p_user_id;
end;
$$;

comment on function public.admin_set_user_active(uuid, boolean) is
  'Activates or deactivates a user profile. Cannot change self or the last active Super Admin.';

revoke all on function public.admin_set_user_active(uuid, boolean) from public;
revoke all on function public.admin_set_user_active(uuid, boolean) from anon;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 10. Guard triggers: block privilege escalation and cross-scope changes
-- -----------------------------------------------------------------------------

create or replace function private.guard_user_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_super boolean;
  v_target uuid;
  v_role_id uuid;
  v_role_name text;
  v_super_count integer;
begin
  if v_actor is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if not private.current_user_has_permission('roles.manage') then
    raise exception 'You do not have permission to manage user roles.' using errcode = '42501';
  end if;

  v_actor_super := private.current_user_is_super_admin();

  if tg_op = 'INSERT' then
    v_target := new.user_id;
    v_role_id := new.role_id;

    if v_target = v_actor then
      raise exception 'You cannot change your own roles.' using errcode = '42501';
    end if;

    select name into v_role_name from public.roles where id = v_role_id;
    if v_role_name is null then
      raise exception 'Role not found.' using errcode = '22023';
    end if;

    if not v_actor_super then
      if v_role_name = 'super_admin' then
        raise exception 'Only a Super Admin can assign the Super Admin role.' using errcode = '42501';
      end if;
      if private.user_has_role(v_target, 'super_admin') then
        raise exception 'Only a Super Admin can change a Super Admin.' using errcode = '42501';
      end if;
      if not private.user_permissions_subset_of_actor(v_target, v_actor) then
        raise exception 'You cannot change roles of a user with permissions you do not hold.' using errcode = '42501';
      end if;
      if not private.role_permissions_subset_of_actor(v_role_id, v_actor) then
        raise exception 'You cannot assign a role with permissions you do not hold.' using errcode = '42501';
      end if;
    end if;

    new.assigned_at := now();
    new.assigned_by := v_actor;
    return new;

  elsif tg_op = 'UPDATE' then
    if new.user_id <> old.user_id or new.role_id <> old.role_id then
      raise exception 'user_roles keys cannot be updated. Delete the row and insert a new one.' using errcode = '22023';
    end if;
    if old.user_id = v_actor then
      raise exception 'You cannot change your own roles.' using errcode = '42501';
    end if;
    if not v_actor_super and private.user_has_role(old.user_id, 'super_admin') then
      raise exception 'Only a Super Admin can change a Super Admin.' using errcode = '42501';
    end if;
    new.assigned_at := now();
    new.assigned_by := v_actor;
    return new;

  else
    v_target := old.user_id;
    v_role_id := old.role_id;

    if v_target = v_actor then
      raise exception 'You cannot change your own roles.' using errcode = '42501';
    end if;

    if not v_actor_super then
      if private.user_has_role(v_target, 'super_admin') then
        raise exception 'Only a Super Admin can change a Super Admin.' using errcode = '42501';
      end if;
      if not private.user_permissions_subset_of_actor(v_target, v_actor) then
        raise exception 'You cannot change roles of a user with permissions you do not hold.' using errcode = '42501';
      end if;
    end if;

    select name into v_role_name from public.roles where id = v_role_id;
    if v_role_name = 'super_admin' then
      select count(distinct ur.user_id) into v_super_count
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      join public.profiles pr on pr.id = ur.user_id
      where r.name = 'super_admin' and pr.is_active;

      if v_super_count <= 1 then
        raise exception 'The last Super Admin cannot lose the Super Admin role.' using errcode = '42501';
      end if;
    end if;

    return old;
  end if;
end;
$$;

drop trigger if exists user_roles_guard on public.user_roles;
create trigger user_roles_guard
  before insert or update or delete on public.user_roles
  for each row execute function private.guard_user_roles();

create or replace function private.guard_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_super boolean;
begin
  if v_actor is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if not private.current_user_has_permission('roles.manage') then
    raise exception 'You do not have permission to manage roles.' using errcode = '42501';
  end if;

  v_actor_super := private.current_user_is_super_admin();

  if tg_op = 'INSERT' then
    if not v_actor_super then
      new.is_system := false;
    end if;
    return new;
  end if;

  if old.is_system and not v_actor_super then
    raise exception 'Only a Super Admin can change system roles.' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    if old.is_system then
      raise exception 'System roles cannot be deleted.' using errcode = '42501';
    end if;
    return old;
  end if;

  if old.is_system and new.name <> old.name then
    raise exception 'System role names cannot be changed.' using errcode = '22023';
  end if;

  if not v_actor_super then
    new.is_system := false;
  end if;

  return new;
end;
$$;

drop trigger if exists roles_guard on public.roles;
create trigger roles_guard
  before insert or update or delete on public.roles
  for each row execute function private.guard_roles();

create or replace function private.guard_role_permissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_super boolean;
  v_role_id uuid;
  v_role_name text;
  v_role_is_system boolean;
  v_permission_code text;
begin
  if v_actor is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if not private.current_user_has_permission('roles.manage') then
    raise exception 'You do not have permission to manage roles.' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' then
    raise exception 'role_permissions rows cannot be updated. Delete and insert instead.' using errcode = '22023';
  end if;

  v_actor_super := private.current_user_is_super_admin();
  v_role_id := case when tg_op = 'INSERT' then new.role_id else old.role_id end;

  select name, is_system into v_role_name, v_role_is_system
  from public.roles where id = v_role_id;

  if v_role_name is null then
    -- The parent role is gone during ON DELETE CASCADE; allow the cleanup.
    if tg_op = 'DELETE' then
      return old;
    end if;
    raise exception 'Role not found.' using errcode = '22023';
  end if;

  if v_role_is_system and not v_actor_super then
    raise exception 'Only a Super Admin can change permissions of a system role.' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    if not exists (select 1 from public.permissions where id = new.permission_id) then
      raise exception 'Permission not found.' using errcode = '22023';
    end if;

    if not v_actor_super then
      select code into v_permission_code
      from public.permissions where id = new.permission_id;

      if not private.current_user_has_permission(v_permission_code) then
        raise exception 'You cannot grant a permission you do not hold.' using errcode = '42501';
      end if;
    end if;

    return new;
  end if;

  -- DELETE
  if not v_actor_super then
    if not private.role_permissions_subset_of_actor(v_role_id, v_actor) then
      raise exception 'You cannot change a role with permissions you do not hold.' using errcode = '42501';
    end if;
  end if;

  return old;
end;
$$;

drop trigger if exists role_permissions_guard on public.role_permissions;
create trigger role_permissions_guard
  before insert or update or delete on public.role_permissions
  for each row execute function private.guard_role_permissions();

create or replace function private.guard_supermarket_managers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if not private.current_user_has_permission('users.manage') then
    raise exception 'You do not have permission to manage supermarket assignments.' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if new.user_id <> old.user_id or new.supermarket_id <> old.supermarket_id then
      raise exception 'supermarket_managers keys cannot be updated.' using errcode = '22023';
    end if;
  end if;

  new.assigned_by := v_actor;
  new.assigned_at := now();
  return new;
end;
$$;

drop trigger if exists supermarket_managers_guard on public.supermarket_managers;
create trigger supermarket_managers_guard
  before insert or update or delete on public.supermarket_managers
  for each row execute function private.guard_supermarket_managers();

-- Audit admin scope changes. Row triggers on the other tables stay in place.
drop trigger if exists audit_supermarket_managers on public.supermarket_managers;
create trigger audit_supermarket_managers
  after insert or update or delete on public.supermarket_managers
  for each row execute function private.audit_row_change();
