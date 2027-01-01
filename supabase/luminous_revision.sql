-- Separate, coordinated rollout only. Old clients will be rejected.
-- Apply after backup/recovery rehearsal and enable VITE_STATE_REVISION for new inserts.
-- No policy, grant, session or license changes.
begin;
alter table public.user_life_os_state
  add column if not exists revision bigint not null default 0;
alter table public.user_life_os_state alter column revision drop default;

create or replace function public.require_next_life_revision()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if tg_op = 'INSERT' then
    if new.revision is distinct from 1 then
      raise exception 'Refresh required: initial revision must be 1';
    end if;
  else
    if new.revision is distinct from old.revision + 1 then
      raise exception 'Refresh required: stale revision';
    end if;
    if old.state ? 'luminous' and (
      jsonb_typeof(new.state -> 'luminous') is distinct from 'object'
      or coalesce((new.state #>> '{luminous,version}')::integer, -1)
         < coalesce((old.state #>> '{luminous,version}')::integer, 1)
    ) then
      raise exception 'Refresh required: existing data would be lost';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists require_next_revision on public.user_life_os_state;
create trigger require_next_revision before insert or update on public.user_life_os_state
  for each row execute function public.require_next_life_revision();
commit;
