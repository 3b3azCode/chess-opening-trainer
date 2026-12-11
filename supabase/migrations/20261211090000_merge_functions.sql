-- Chess Opening Trainer, schema v2 (Phase 7.5.3): server-side merge writes.
--
-- The client decides WHAT to upload, but the database decides whether a write may replace what is
-- stored, atomically, so two devices importing or syncing at the same time can never make a row
-- go backwards (no lost reviews, no lower counters, no overwritten settings).
--
-- All functions are SECURITY INVOKER: they run with the caller's privileges and RLS, the owner is
-- always auth.uid(), and anon cannot execute them. Batches are bounded.

-- Position cards: replace only a copy with fewer reviews, or the same reviews but an older review.
create or replace function public.merge_position_cards(cards jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  written integer;
begin
  if jsonb_typeof(cards) is distinct from 'array' or jsonb_array_length(cards) > 500 then
    raise exception 'cards must be an array of at most 500 rows' using errcode = '22023';
  end if;
  insert into public.position_cards as stored (user_id, card_id, opening_id, card_version, card, reviews, last_reviewed_at, due_at)
  select (select auth.uid()), r.card_id, r.opening_id, r.card_version, r.card, r.reviews, r.last_reviewed_at, r.due_at
  from jsonb_to_recordset(cards) as r (card_id text, opening_id text, card_version integer, card jsonb, reviews integer, last_reviewed_at timestamptz, due_at timestamptz)
  on conflict (user_id, card_id) do update
    set opening_id = excluded.opening_id,
        card_version = excluded.card_version,
        card = excluded.card,
        reviews = excluded.reviews,
        last_reviewed_at = excluded.last_reviewed_at,
        due_at = excluded.due_at
    where excluded.reviews > stored.reviews
       or (excluded.reviews = stored.reviews
           and coalesce(excluded.last_reviewed_at, '-infinity'::timestamptz) > coalesce(stored.last_reviewed_at, '-infinity'::timestamptz));
  get diagnostics written = row_count;
  return written;
end;
$$;

-- Line progress: counters and times only grow (greatest() ignores NULLs).
create or replace function public.merge_line_progress(lines jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  written integer;
begin
  if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) > 500 then
    raise exception 'lines must be an array of at most 500 rows' using errcode = '22023';
  end if;
  insert into public.line_progress as stored (user_id, line_key, completions, last_completed_at, learned_at)
  select (select auth.uid()), r.line_key, r.completions, r.last_completed_at, r.learned_at
  from jsonb_to_recordset(lines) as r (line_key text, completions integer, last_completed_at timestamptz, learned_at timestamptz)
  on conflict (user_id, line_key) do update
    set completions = greatest(stored.completions, excluded.completions),
        last_completed_at = greatest(stored.last_completed_at, excluded.last_completed_at),
        learned_at = greatest(stored.learned_at, excluded.learned_at)
    where excluded.completions > stored.completions
       or excluded.last_completed_at > stored.last_completed_at
       or (stored.last_completed_at is null and excluded.last_completed_at is not null)
       or excluded.learned_at > stored.learned_at
       or (stored.learned_at is null and excluded.learned_at is not null);
  get diagnostics written = row_count;
  return written;
end;
$$;

-- Settings: add only the fields the account does not have yet (existing values win), stamping
-- just the added fields. `stamp` is the client time in ms since epoch.
create or replace function public.fill_user_settings(additions jsonb, stamp bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  stamps jsonb;
  result jsonb;
begin
  if jsonb_typeof(additions) is distinct from 'object' or octet_length(additions::text) > 4096 then
    raise exception 'additions must be a small object' using errcode = '22023';
  end if;
  select coalesce(jsonb_object_agg(key, stamp), '{}'::jsonb) into stamps from jsonb_object_keys(additions) as key;
  insert into public.user_settings as stored (user_id, settings, field_updated_at)
  values ((select auth.uid()), additions, stamps)
  on conflict (user_id) do update
    set settings = excluded.settings || stored.settings,
        field_updated_at = (
          select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
          from jsonb_each(excluded.field_updated_at)
          where not stored.settings ? key
        ) || stored.field_updated_at
  returning settings into result;
  return result;
end;
$$;

revoke all on function public.merge_position_cards(jsonb) from public, anon;
revoke all on function public.merge_line_progress(jsonb) from public, anon;
revoke all on function public.fill_user_settings(jsonb, bigint) from public, anon;
grant execute on function public.merge_position_cards(jsonb) to authenticated;
grant execute on function public.merge_line_progress(jsonb) to authenticated;
grant execute on function public.fill_user_settings(jsonb, bigint) to authenticated;
