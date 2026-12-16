-- Chess Opening Trainer, schema v6: puzzle results per account, synced like the training progress.
--
-- One row per puzzle the user has tried:
-- - first_result / first_at: the outcome and time of the FIRST attempt anywhere (a later device
--   never overwrites it with a later attempt). The order of first attempts is what a puzzle
--   streak ("solved without a mistake in a row") is computed from.
-- - solved_at: the first time the puzzle was solved cleanly (null while it never was). When the
--   first attempt was clean it equals first_at.
-- Writes go through merge_puzzle_results, which never moves a row backwards: an earlier first
-- attempt wins, and solved_at only moves to an earlier time or from null to a time.

create table public.puzzle_results (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  puzzle_id text not null check (char_length(puzzle_id) between 1 and 20),
  first_result text not null check (first_result in ('solved', 'failed')),
  first_at timestamptz not null,
  solved_at timestamptz,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, puzzle_id),
  check (first_result = 'failed' or solved_at is not null)
);

create trigger touch_puzzle_results before update on public.puzzle_results for each row execute function public.touch_row();

revoke all on public.puzzle_results from anon, authenticated;
alter table public.puzzle_results enable row level security;
alter table public.puzzle_results force row level security;
grant select, insert, update, delete on public.puzzle_results to authenticated;
create policy puzzle_results_own on public.puzzle_results for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- rows: [{ puzzle_id, first_result, first_at, solved_at }], at most 500.
create or replace function public.merge_puzzle_results(rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  written integer;
begin
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 500 then
    raise exception 'rows must be an array of at most 500 rows' using errcode = '22023';
  end if;
  insert into public.puzzle_results as stored (user_id, puzzle_id, first_result, first_at, solved_at)
  select (select auth.uid()), r.puzzle_id, r.first_result, r.first_at, r.solved_at
  from jsonb_to_recordset(rows) as r (puzzle_id text, first_result text, first_at timestamptz, solved_at timestamptz)
  on conflict (user_id, puzzle_id) do update
    set first_result = case when excluded.first_at < stored.first_at then excluded.first_result else stored.first_result end,
        first_at = least(stored.first_at, excluded.first_at),
        -- least() ignores nulls: the earliest known clean solve.
        solved_at = least(stored.solved_at, excluded.solved_at)
    where excluded.first_at < stored.first_at
       or (excluded.solved_at is not null and (stored.solved_at is null or excluded.solved_at < stored.solved_at));
  get diagnostics written = row_count;
  return written;
end;
$$;

revoke all on function public.merge_puzzle_results(jsonb) from public, anon;
grant execute on function public.merge_puzzle_results(jsonb) to authenticated;

-- delete_my_data also deletes the puzzle results.
create or replace function public.delete_my_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.training_sessions where user_id = (select auth.uid());
  delete from public.position_cards where user_id = (select auth.uid());
  delete from public.line_progress where user_id = (select auth.uid());
  delete from public.game_reviews where user_id = (select auth.uid());
  delete from public.game_variations where user_id = (select auth.uid());
  delete from public.saved_games where user_id = (select auth.uid());
  delete from public.chess_accounts where user_id = (select auth.uid());
  delete from public.user_settings where user_id = (select auth.uid());
  delete from public.daily_activity where user_id = (select auth.uid());
  delete from public.puzzle_results where user_id = (select auth.uid());
$$;
