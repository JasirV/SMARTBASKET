-- =============================================================================
-- SmartBasket UAE - 0009 Reference roles and permissions
-- Base RBAC rows that RLS policies depend on. These are configuration rows,
-- not demo data, so they ship in a migration and exist in every environment.
-- =============================================================================

insert into public.roles (name, description, is_system)
values
  ('customer', 'Signed-in shopper. No staff permissions.', true),
  ('catalog_manager', 'Manages supermarkets, branches, categories, products, prices, flyers, offers, and store navigation.', true),
  ('data_importer', 'Runs data imports and manages imported catalog data.', true),
  ('admin', 'Full access to all platform permissions, including users and audit logs.', true)
on conflict (name) do nothing;

insert into public.permissions (code, description)
values
  ('catalog.write', 'Create, update, and delete catalog, pricing, flyer, offer, and store navigation data.'),
  ('imports.write', 'Manage data sources, import jobs, and imported catalog data.'),
  ('users.manage', 'Manage roles, permissions, and user role assignments.'),
  ('audit.read', 'Read audit logs.')
on conflict (code) do nothing;

-- admin: all permissions.
-- catalog_manager: catalog.write.
-- data_importer: catalog.write and imports.write.
-- customer: no staff permissions.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p
  on r.name = 'admin'
  or (r.name = 'catalog_manager' and p.code = 'catalog.write')
  or (r.name = 'data_importer' and p.code in ('catalog.write', 'imports.write'))
on conflict (role_id, permission_id) do nothing;
