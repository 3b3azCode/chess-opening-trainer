-- Chess Opening Trainer, schema v4 (Phase 7.5.5): sync of reviewed games, analysis cache and
-- explored variations.
--
-- - game_variations: the newest edit (client time) wins, atomically.
-- - game_reviews stay immutable rows. A review computed again with the same analysis identity
--   (Reanalyze) replaces the stored one only when it is newer: delete + insert in one statement
--   batch, so another device never ends up with no review or an older one.
--
-- SECURITY INVOKER (RLS applies, owner = auth.uid()), executable by authenticated only.

create or replace function public.merge_game_variations(rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  written integer;
begin
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 100 then
    raise exception 'rows must be an array of at most 100 variations' using errcode = '22023';
  end if;
  insert into public.game_variations as stored (user_id, game_key, content_hash, pgn, client_updated_at)
  select (select auth.uid()), r.game_key, r.content_hash, r.pgn, r.client_updated_at
  from jsonb_to_recordset(rows) as r (game_key text, content_hash text, pgn text, client_updated_at timestamptz)
  on conflict (user_id, game_key) do update
    set content_hash = excluded.content_hash,
        pgn = excluded.pgn,
        client_updated_at = excluded.client_updated_at
    where excluded.client_updated_at > stored.client_updated_at;
  get diagnostics written = row_count;
  return written;
end;
$$;

create or replace function public.put_game_reviews(rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  written integer;
begin
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 10 then
    raise exception 'rows must be an array of at most 10 reviews' using errcode = '22023';
  end if;
  -- Older copies of the same analysis identity are replaced by newer ones.
  delete from public.game_reviews as stored
  using jsonb_to_recordset(rows) as r (cache_key text, saved_at timestamptz)
  where stored.user_id = (select auth.uid()) and stored.cache_key = r.cache_key and stored.saved_at < r.saved_at;
  insert into public.game_reviews (user_id, cache_key, game_key, content_hash, engine_name, engine_build, settings, algorithm_version, result, saved_at)
  select (select auth.uid()), r.cache_key, r.game_key, r.content_hash, r.engine_name, r.engine_build, r.settings, r.algorithm_version, r.result, r.saved_at
  from jsonb_to_recordset(rows) as r (cache_key text, game_key text, content_hash text, engine_name text, engine_build text, settings jsonb, algorithm_version integer, result jsonb, saved_at timestamptz)
  on conflict (user_id, cache_key) do nothing;
  get diagnostics written = row_count;
  return written;
end;
$$;

revoke all on function public.merge_game_variations(jsonb) from public, anon;
revoke all on function public.put_game_reviews(jsonb) from public, anon;
grant execute on function public.merge_game_variations(jsonb) to authenticated;
grant execute on function public.put_game_reviews(jsonb) to authenticated;
