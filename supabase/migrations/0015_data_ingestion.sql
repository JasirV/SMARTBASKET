-- =============================================================================
-- SmartBasket UAE - 0015 Data ingestion support
-- Extends catalog/provenance tables for authorized imports and job auditing.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- data_sources: new source types and connector metadata
-- -----------------------------------------------------------------------------

alter table public.data_sources
  drop constraint if exists data_sources_type_check;

alter table public.data_sources
  add constraint data_sources_type_check check (
    source_type in (
      'manual', 'flyer_upload', 'csv_import', 'excel_import',
      'api', 'feed', 'partner', 'd4d', 'seed'
    )
  );

alter table public.data_sources
  add column if not exists connector_key text;

alter table public.data_sources
  add column if not exists config jsonb not null default '{}'::jsonb;

alter table public.data_sources
  add constraint data_sources_connector_key_check check (
    connector_key is null or connector_key in (
      'authorized_api', 'official_feed', 'data_partnership', 'd4d'
    )
  );

alter table public.data_sources
  add constraint data_sources_config_check check (jsonb_typeof(config) = 'object');

comment on column public.data_sources.connector_key is
  'Optional key for a prepared authorized connector. No secrets are stored here.';

-- -----------------------------------------------------------------------------
-- Provenance columns on prices, offers, and flyers
-- -----------------------------------------------------------------------------

alter table public.product_prices
  add column if not exists source_reference text;

alter table public.product_prices
  add column if not exists imported_at timestamptz;

alter table public.offers
  add column if not exists source_reference text;

alter table public.offers
  add column if not exists imported_at timestamptz;

alter table public.flyers
  add column if not exists source_reference text;

alter table public.flyers
  add column if not exists imported_at timestamptz;

create index if not exists product_prices_source_reference_idx
  on public.product_prices (source_reference)
  where source_reference is not null;

create index if not exists offers_source_reference_idx
  on public.offers (source_reference)
  where source_reference is not null;

create index if not exists flyers_source_reference_idx
  on public.flyers (source_reference)
  where source_reference is not null;

-- -----------------------------------------------------------------------------
-- data_import_jobs: retry/summary/payload columns
-- -----------------------------------------------------------------------------

alter table public.data_import_jobs
  drop constraint if exists data_import_jobs_type_check;

alter table public.data_import_jobs
  add constraint data_import_jobs_type_check check (
    job_type in ('flyers', 'prices', 'products', 'offers', 'supermarkets', 'other')
  );

alter table public.data_import_jobs
  add column if not exists file_name text;

alter table public.data_import_jobs
  add column if not exists file_format text;

alter table public.data_import_jobs
  add column if not exists dry_run boolean not null default false;

alter table public.data_import_jobs
  add column if not exists retry_of uuid references public.data_import_jobs (id) on delete set null;

alter table public.data_import_jobs
  add column if not exists records_created integer not null default 0;

alter table public.data_import_jobs
  add column if not exists records_updated integer not null default 0;

alter table public.data_import_jobs
  add column if not exists records_skipped integer not null default 0;

alter table public.data_import_jobs
  add column if not exists source_payload jsonb;

alter table public.data_import_jobs
  add constraint data_import_jobs_file_format_check check (
    file_format is null or file_format in ('csv', 'xlsx', 'manual', 'connector')
  );

alter table public.data_import_jobs
  add constraint data_import_jobs_counts_extended_check check (
    records_created >= 0 and records_updated >= 0 and records_skipped >= 0
  );

alter table public.data_import_jobs
  add constraint data_import_jobs_source_payload_check check (
    source_payload is null or jsonb_typeof(source_payload) = 'object'
  );

-- -----------------------------------------------------------------------------
-- data_import_job_rows: per-row audit trail
-- -----------------------------------------------------------------------------

create table if not exists public.data_import_job_rows (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.data_import_jobs (id) on delete cascade,
  row_number integer not null,
  status text not null,
  issues jsonb not null default '[]'::jsonb,
  row_data jsonb,
  target_id uuid,
  created_at timestamptz not null default now(),
  constraint data_import_job_rows_status_check check (
    status in ('created', 'updated', 'unchanged', 'skipped', 'failed')
  ),
  constraint data_import_job_rows_issues_check check (jsonb_typeof(issues) = 'array'),
  constraint data_import_job_rows_row_data_check check (
    row_data is null or jsonb_typeof(row_data) = 'object'
  )
);

comment on table public.data_import_job_rows is
  'Per-row results for an import job. Written by trusted import jobs.';

create index if not exists data_import_job_rows_job_id_idx
  on public.data_import_job_rows (job_id);

create index if not exists data_import_job_rows_status_idx
  on public.data_import_job_rows (status);

alter table public.data_import_job_rows enable row level security;

create policy "Import managers can manage import job rows"
  on public.data_import_job_rows for all
  to authenticated
  using (private.current_user_has_permission('imports.manage'))
  with check (private.current_user_has_permission('imports.manage'));

revoke all on table public.data_import_job_rows from anon, authenticated;
grant select, insert, update, delete on table public.data_import_job_rows to authenticated;
grant all on table public.data_import_job_rows to service_role;
