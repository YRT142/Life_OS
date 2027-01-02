-- Run separately after the existing paid-state migrations. No row backfill.
begin;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('lifeos-meals','lifeos-meals',false,524288,array['image/jpeg'])
on conflict (id) do nothing;

do $$
begin
  if exists (select 1 from storage.buckets where id='lifeos-meals' and
    (public is distinct from false or file_size_limit is distinct from 524288
     or allowed_mime_types is distinct from array['image/jpeg'])) then
    raise exception 'Existing bucket configuration differs. Review before proceeding.';
  end if;
end $$;

drop policy if exists lifeos_meals_insert on storage.objects;
create policy lifeos_meals_insert on storage.objects for insert to authenticated
with check (bucket_id='lifeos-meals' and public.has_active_license()
  and name ~ ('^' || (select auth.uid())::text || '/meals/[a-zA-Z0-9_-]+[.]jpg$'));

drop policy if exists lifeos_meals_read on storage.objects;
create policy lifeos_meals_read on storage.objects for select to authenticated
using (bucket_id='lifeos-meals' and public.has_active_license()
  and name ~ ('^' || (select auth.uid())::text || '/meals/[a-zA-Z0-9_-]+[.]jpg$'));

drop policy if exists lifeos_meals_remove on storage.objects;
create policy lifeos_meals_remove on storage.objects for delete to authenticated
using (bucket_id='lifeos-meals' and public.has_active_license()
  and name ~ ('^' || (select auth.uid())::text || '/meals/[a-zA-Z0-9_-]+[.]jpg$'));

-- Prevent a stale client or a backup import from removing an existing selection.
create or replace function public.keep_life_body_choice()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if old.state #> '{health,bodySexLocked}' = 'true'::jsonb
    and old.state #>> '{health,bodySex}' in ('male','female')
    and (new.state #> '{health,bodySexLocked}' is distinct from 'true'::jsonb
      or new.state #>> '{health,bodySex}' is distinct from old.state #>> '{health,bodySex}') then
    raise exception 'Body choice is permanent';
  end if;
  return new;
end $$;
drop trigger if exists keep_life_body_choice on public.user_life_os_state;
create trigger keep_life_body_choice before update of state on public.user_life_os_state
  for each row execute function public.keep_life_body_choice();
commit;
