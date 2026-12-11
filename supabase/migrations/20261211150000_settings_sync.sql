-- Chess Opening Trainer, schema v3 (Phase 7.5.4): per-field settings sync.
--
-- Conflict rule for settings: the newest change of each field wins. Every field carries the
-- client time (ms since epoch) of its last change in field_updated_at. A field is written only
-- when the sent stamp is newer than the stored one, atomically, so two devices changing
-- different settings both keep their change and an older change never overwrites a newer one.
--
-- SECURITY INVOKER (RLS applies, owner = auth.uid()), executable by authenticated only.

create or replace function public.merge_user_settings(changes jsonb, stamps jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  result jsonb;
begin
  if jsonb_typeof(changes) is distinct from 'object' or jsonb_typeof(stamps) is distinct from 'object'
     or octet_length(changes::text) > 4096 or octet_length(stamps::text) > 4096 then
    raise exception 'changes and stamps must be small objects' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(changes) as key
    where jsonb_typeof(stamps -> key) is distinct from 'number'
  ) then
    raise exception 'every changed field needs a numeric stamp' using errcode = '22023';
  end if;

  insert into public.user_settings as stored (user_id, settings, field_updated_at)
  values (
    (select auth.uid()),
    changes,
    (select coalesce(jsonb_object_agg(key, stamps -> key), '{}'::jsonb) from jsonb_object_keys(changes) as key)
  )
  on conflict (user_id) do update
    set settings = stored.settings || (
          select coalesce(jsonb_object_agg(c.key, c.value), '{}'::jsonb)
          from jsonb_each(excluded.settings) as c
          where (excluded.field_updated_at ->> c.key)::numeric > coalesce((stored.field_updated_at ->> c.key)::numeric, -1)
        ),
        field_updated_at = stored.field_updated_at || (
          select coalesce(jsonb_object_agg(s.key, s.value), '{}'::jsonb)
          from jsonb_each(excluded.field_updated_at) as s
          where (s.value #>> '{}')::numeric > coalesce((stored.field_updated_at ->> s.key)::numeric, -1)
        )
  returning settings into result;
  return result;
end;
$$;

revoke all on function public.merge_user_settings(jsonb, jsonb) from public, anon;
grant execute on function public.merge_user_settings(jsonb, jsonb) to authenticated;
