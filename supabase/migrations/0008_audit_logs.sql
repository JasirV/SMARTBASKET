-- =============================================================================
-- SmartBasket UAE - 0008 Audit logs
-- Module: Audit logs
-- Append-only log of data changes. Row triggers write one log row for every
-- INSERT, UPDATE, and DELETE on the tracked tables. actor_user_id is stored
-- without a foreign key so the log keeps the original actor id forever.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 22. Audit logs
-- -----------------------------------------------------------------------------

create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_user_id uuid,
  actor_type text not null default 'system',
  action text not null,
  table_name text,
  record_pk text,
  old_data jsonb,
  new_data jsonb,
  constraint audit_logs_actor_type_check check (actor_type in ('user', 'system', 'service')),
  constraint audit_logs_action_check check (char_length(action) between 1 and 64),
  constraint audit_logs_table_name_length check (table_name is null or char_length(table_name) <= 80)
);

comment on table public.audit_logs is
  'Audit logs module: append-only record of data changes. Read requires the audit.read permission.';
comment on column public.audit_logs.actor_user_id is
  'auth.uid() of the caller when known. No foreign key so logs stay immutable if a user is removed.';
comment on column public.audit_logs.actor_type is
  'user when an auth user made the change, otherwise system (triggers, seed, jobs).';
comment on column public.audit_logs.action is
  'insert, update, or delete for trigger rows. Trusted server jobs may log other short action names.';

create index audit_logs_occurred_at_idx on public.audit_logs (occurred_at desc);
create index audit_logs_table_record_idx on public.audit_logs (table_name, record_pk);
create index audit_logs_actor_user_id_idx on public.audit_logs (actor_user_id)
  where actor_user_id is not null;

-- Blocks UPDATE and DELETE so the log can only grow.
create or replace function private.prevent_audit_log_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only; % is not allowed', tg_op
    using errcode = 'P0001';
end;
$$;

comment on function private.prevent_audit_log_change() is
  'Raises an error for any UPDATE or DELETE on audit_logs.';

create trigger audit_logs_append_only
  before update or delete on public.audit_logs
  for each row execute function private.prevent_audit_log_change();

-- Writes one audit row per change on tables that have an id column.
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

  -- Most tables have an id column. role_permissions has a composite key instead.
  v_pk := coalesce(v_new ->> 'id', v_old ->> 'id');
  if v_pk is null then
    v_pk := nullif(
      concat_ws(
        ':',
        coalesce(v_new ->> 'role_id', v_old ->> 'role_id'),
        coalesce(v_new ->> 'permission_id', v_old ->> 'permission_id')
      ),
      ''
    );
  end if;

  insert into public.audit_logs (
    actor_user_id, actor_type, action, table_name, record_pk, old_data, new_data
  )
  values (v_actor, v_actor_type, v_action, v_table, v_pk, v_old, v_new);

  return null;
end;
$$;

comment on function private.audit_row_change() is
  'After-insert/update/delete trigger that appends a row to audit_logs.';

-- Attach the audit trigger to every tracked table.
do $$
declare
  t text;
  tracked_tables text[] := array[
    'profiles',
    'roles',
    'permissions',
    'role_permissions',
    'user_roles',
    'supermarkets',
    'branches',
    'categories',
    'products',
    'data_sources',
    'data_import_jobs',
    'product_prices',
    'flyers',
    'flyer_pages',
    'offers',
    'guest_carts',
    'cart_items',
    'store_maps',
    'store_sections',
    'product_locations',
    'navigation_nodes',
    'navigation_edges'
  ];
begin
  foreach t in array tracked_tables loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row_change()',
      'audit_' || t,
      t
    );
  end loop;
end;
$$;

alter table public.audit_logs enable row level security;

create policy "Auditors can read audit logs"
  on public.audit_logs for select
  to authenticated
  using (private.current_user_has_permission('audit.read'));

-- No INSERT, UPDATE, or DELETE policy: triggers and trusted server jobs write
-- logs. audit_logs is append-only and cannot be changed after insert.
revoke all on table public.audit_logs from anon, authenticated;
grant select on table public.audit_logs to authenticated;
grant all on table public.audit_logs to service_role;
