-- =============================================================================
-- SmartBasket UAE - 0012 RBAC admin policies, manager scope, and reports view
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Roles, permissions, role_permissions, user_roles
-- Guard triggers from 0010 enforce privilege limits. RLS checks the permission.
-- -----------------------------------------------------------------------------

drop policy if exists "User managers can manage roles" on public.roles;

create policy "Role managers can manage roles"
  on public.roles for all
  to authenticated
  using (private.current_user_has_permission('roles.manage'))
  with check (private.current_user_has_permission('roles.manage'));

-- Permission codes are configuration. Only migrations and the service role
-- write them; authenticated staff can read them.
drop policy if exists "User managers can manage permissions" on public.permissions;

revoke insert, update, delete on table public.permissions from authenticated;

drop policy if exists "User managers can manage role permissions" on public.role_permissions;

create policy "Role managers can manage role permissions"
  on public.role_permissions for all
  to authenticated
  using (private.current_user_has_permission('roles.manage'))
  with check (private.current_user_has_permission('roles.manage'));

drop policy if exists "User managers can manage role assignments" on public.user_roles;

create policy "Role managers can manage role assignments"
  on public.user_roles for all
  to authenticated
  using (private.current_user_has_permission('roles.manage'))
  with check (private.current_user_has_permission('roles.manage'));

-- -----------------------------------------------------------------------------
-- Supermarket manager assignments
-- -----------------------------------------------------------------------------

alter table public.supermarket_managers enable row level security;

create policy "Managers can read their own supermarket assignments"
  on public.supermarket_managers for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "User managers can read all supermarket assignments"
  on public.supermarket_managers for select
  to authenticated
  using (private.current_user_has_permission('users.manage'));

create policy "User managers can manage supermarket assignments"
  on public.supermarket_managers for all
  to authenticated
  using (private.current_user_has_permission('users.manage'))
  with check (private.current_user_has_permission('users.manage'));

revoke all on table public.supermarket_managers from anon, authenticated;
grant select on table public.supermarket_managers to authenticated;
grant insert, update, delete on table public.supermarket_managers to authenticated;
grant all on table public.supermarket_managers to service_role;

-- -----------------------------------------------------------------------------
-- Comparison statistics view for reports (data analysts, admins, super admins)
-- security_invoker = true applies the caller's RLS on the base tables.
-- Only active products and active supermarkets are included.
-- -----------------------------------------------------------------------------

create view public.comparison_statistics
with (security_invoker = true)
as
select
  p.id as product_id,
  p.slug as product_slug,
  p.name_en as product_name_en,
  p.name_ar as product_name_ar,
  p.brand as product_brand,
  p.unit as product_unit,
  p.quantity as product_quantity,
  count(distinct pp.supermarket_id) as supermarket_count,
  min(pp.price) as min_price,
  max(pp.price) as max_price,
  round(avg(pp.price), 2) as avg_price,
  (max(pp.price) - min(pp.price)) as price_spread,
  count(*) filter (where pp.price_verified_at is not null) as verified_price_count,
  (
    select count(*)
    from public.offers o
    where o.product_id = p.id
      and o.is_active
      and o.valid_from <= now()
      and o.valid_to >= now()
      and (
        o.flyer_id is null
        or exists (
          select 1
          from public.flyers f
          where f.id = o.flyer_id
            and f.status = 'published'
            and f.valid_to >= now()
        )
      )
  ) as active_offer_count,
  max(pp.price_verified_at) as last_verified_at
from public.products p
join public.product_prices pp on pp.product_id = p.id
join public.supermarkets s on s.id = pp.supermarket_id and s.is_active
where p.is_active
  -- Only report readers see rows. Service role and direct SQL have no auth.uid().
  and (private.current_user_has_permission('reports.read') or auth.uid() is null)
group by p.id, p.slug, p.name_en, p.name_ar, p.brand, p.unit, p.quantity;

comment on view public.comparison_statistics is
  'Price comparison statistics per active product across active supermarkets. Rows require reports.read (or service_role / direct SQL). Includes unverified demonstration rows; check verified_price_count and last_verified_at.';

revoke all on public.comparison_statistics from anon, authenticated;
grant select on public.comparison_statistics to authenticated, service_role;
