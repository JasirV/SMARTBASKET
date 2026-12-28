-- =============================================================================
-- SmartBasket UAE - 0014 Indoor navigation floor plan
-- Adds store_maps.floor_plan_url and the store-floor-plans storage bucket.
-- =============================================================================

alter table public.store_maps
  add column if not exists floor_plan_url text;

comment on column public.store_maps.floor_plan_url is
  'Public URL of the uploaded floor plan image for this store map.';

-- Storage policies use the storage schema, which exists on hosted Supabase.
-- The guard keeps local PGlite validation working when storage is absent.
do $$
begin
  if to_regclass('storage.buckets') is not null
     and to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public)
    values ('store-floor-plans', 'store-floor-plans', true)
    on conflict (id) do update set public = true;

    drop policy if exists "Store floor plans are publicly readable" on storage.objects;
    create policy "Store floor plans are publicly readable"
      on storage.objects for select
      to anon, authenticated
      using (bucket_id = 'store-floor-plans');

    drop policy if exists "Store managers can upload floor plans" on storage.objects;
    create policy "Store managers can upload floor plans"
      on storage.objects for insert
      to authenticated
      with check (
        bucket_id = 'store-floor-plans'
        and private.current_user_has_permission('stores.manage')
      );

    drop policy if exists "Store managers can update floor plans" on storage.objects;
    create policy "Store managers can update floor plans"
      on storage.objects for update
      to authenticated
      using (
        bucket_id = 'store-floor-plans'
        and private.current_user_has_permission('stores.manage')
      )
      with check (
        bucket_id = 'store-floor-plans'
        and private.current_user_has_permission('stores.manage')
      );

    drop policy if exists "Store managers can delete floor plans" on storage.objects;
    create policy "Store managers can delete floor plans"
      on storage.objects for delete
      to authenticated
      using (
        bucket_id = 'store-floor-plans'
        and private.current_user_has_permission('stores.manage')
      );
  end if;
end $$;
