-- =============================================================================
-- SmartBasket UAE - 0003 Data import jobs
-- Module: Data import jobs (data_sources is created in 0002_catalog.sql)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 21. Data import jobs
-- -----------------------------------------------------------------------------

create table public.data_import_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.data_sources (id) on delete restrict,
  job_type text not null,
  status text not null default 'pending',
  triggered_by uuid references public.profiles (id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  records_total integer not null default 0,
  records_processed integer not null default 0,
  records_failed integer not null default 0,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint data_import_jobs_type_check check (
    job_type in ('flyers', 'prices', 'products', 'supermarkets', 'other')
  ),
  constraint data_import_jobs_status_check check (
    status in ('pending', 'running', 'succeeded', 'failed', 'cancelled')
  ),
  constraint data_import_jobs_counts_check check (
    records_total >= 0 and records_processed >= 0 and records_failed >= 0
  ),
  constraint data_import_jobs_time_check check (
    started_at is null or finished_at is null or finished_at >= started_at
  ),
  constraint data_import_jobs_metadata_check check (jsonb_typeof(metadata) = 'object')
);

comment on table public.data_import_jobs is
  'Tracks flyer, price, and product import runs. Written by trusted server jobs.';

create index data_import_jobs_source_id_idx on public.data_import_jobs (source_id);
create index data_import_jobs_status_idx on public.data_import_jobs (status);
create index data_import_jobs_created_at_idx on public.data_import_jobs (created_at desc);
create index data_import_jobs_triggered_by_idx on public.data_import_jobs (triggered_by)
  where triggered_by is not null;

create trigger data_import_jobs_set_updated_at
  before update on public.data_import_jobs
  for each row execute function private.set_updated_at();

alter table public.data_import_jobs enable row level security;

create policy "Importers can manage data import jobs"
  on public.data_import_jobs for all
  to authenticated
  using (private.current_user_has_permission('imports.write'))
  with check (private.current_user_has_permission('imports.write'));

revoke all on table public.data_import_jobs from anon, authenticated;
grant select, insert, update, delete on table public.data_import_jobs to authenticated;
grant all on table public.data_import_jobs to service_role;
