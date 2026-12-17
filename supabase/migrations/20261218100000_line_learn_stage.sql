-- Chess Opening Trainer, schema v7: the LEARN stage of a line (learning flow redesign).
--
-- A line has three learning stages. Two were already stored:
-- - train (learned_at): the line was played to its end in the guided Learn mode;
-- - practice (completions, last_completed_at): the line was played to its end from memory.
-- This adds the first one:
-- - learn (explored_at): the first time the line was read to its end in the opening explorer.
-- merge_line_progress keeps every rule it had and keeps the EARLIEST explored_at (nothing ever moves
-- backwards). Rows and policies are unchanged: RLS stays enabled and forced, owner only.

alter table public.line_progress add column explored_at timestamptz;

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
  insert into public.line_progress as stored (user_id, line_key, completions, last_completed_at, learned_at, explored_at)
  select (select auth.uid()), r.line_key, r.completions, r.last_completed_at, r.learned_at, r.explored_at
  from jsonb_to_recordset(lines) as r (line_key text, completions integer, last_completed_at timestamptz, learned_at timestamptz, explored_at timestamptz)
  on conflict (user_id, line_key) do update
    set completions = greatest(stored.completions, excluded.completions),
        last_completed_at = greatest(stored.last_completed_at, excluded.last_completed_at),
        learned_at = greatest(stored.learned_at, excluded.learned_at),
        -- least() ignores nulls: the first time the line was read.
        explored_at = least(stored.explored_at, excluded.explored_at)
    where excluded.completions > stored.completions
       or excluded.last_completed_at > stored.last_completed_at
       or (stored.last_completed_at is null and excluded.last_completed_at is not null)
       or excluded.learned_at > stored.learned_at
       or (stored.learned_at is null and excluded.learned_at is not null)
       or excluded.explored_at < stored.explored_at
       or (stored.explored_at is null and excluded.explored_at is not null);
  get diagnostics written = row_count;
  return written;
end;
$$;

revoke all on function public.merge_line_progress(jsonb) from public, anon;
grant execute on function public.merge_line_progress(jsonb) to authenticated;
