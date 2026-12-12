-- Chess Opening Trainer, schema v5 (Phase 10.1): daily usage and admin-only reports.
--
-- - daily_activity: how much each account used the app per day, one row per device. Each device sends
--   its own running totals and the larger value wins, so repeating an upload never counts twice and
--   two devices add up. Owner-only like every other user table.
-- - app_admins: who may read the reports. No policy and no privilege for any client role: rows are
--   added in the Supabase SQL editor only (docs/SUPABASE_SETUP.md), never through the app.
-- - admin_* functions: SECURITY DEFINER, because they read across accounts. Each one first checks
--   that the caller is in app_admins and otherwise fails. They return emails and usage numbers; they
--   never read password hashes, tokens, training contents, games or chess usernames.

-- ---------------------------------------------------------------------------------------------
-- Daily usage
-- ---------------------------------------------------------------------------------------------
create table public.daily_activity (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The user's own calendar day.
  day date not null,
  device text not null check (device ~ '^[A-Za-z0-9-]{8,40}$'),
  visits integer not null default 0 check (visits between 0 and 100000),
  openings integer not null default 0 check (openings between 0 and 100000),
  trainings integer not null default 0 check (trainings between 0 and 100000),
  games integer not null default 0 check (games between 0 and 100000),
  analyses integer not null default 0 check (analyses between 0 and 100000),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, day, device)
);
create index daily_activity_day on public.daily_activity (day);

create trigger touch_daily_activity before update on public.daily_activity for each row execute function public.touch_row();

revoke all on public.daily_activity from anon, authenticated;
alter table public.daily_activity enable row level security;
alter table public.daily_activity force row level security;
grant select, insert, update, delete on public.daily_activity to authenticated;
create policy daily_activity_own on public.daily_activity for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Running totals of one device. Days far from today (a wrong clock) are ignored.
create or replace function public.merge_daily_activity(rows jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) > 100 then
    raise exception 'rows must be an array of at most 100 items' using errcode = '22023';
  end if;
  insert into public.daily_activity as stored (user_id, day, device, visits, openings, trainings, games, analyses)
  select (select auth.uid()), r.day, r.device, coalesce(max(r.visits), 0), coalesce(max(r.openings), 0),
    coalesce(max(r.trainings), 0), coalesce(max(r.games), 0), coalesce(max(r.analyses), 0)
  from jsonb_to_recordset(rows) as r(day date, device text, visits integer, openings integer, trainings integer, games integer, analyses integer)
  where r.day between current_date - 60 and current_date + 1
  group by r.day, r.device
  on conflict (user_id, day, device) do update
    set visits = greatest(stored.visits, excluded.visits),
        openings = greatest(stored.openings, excluded.openings),
        trainings = greatest(stored.trainings, excluded.trainings),
        games = greatest(stored.games, excluded.games),
        analyses = greatest(stored.analyses, excluded.analyses);
end;
$$;

revoke all on function public.merge_daily_activity(jsonb) from public, anon;
grant execute on function public.merge_daily_activity(jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------------------------
create table public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
revoke all on public.app_admins from anon, authenticated;
alter table public.app_admins enable row level security;
alter table public.app_admins force row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.app_admins where user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Reports. The helpers live in a schema that the API does not expose and no client role may use.
-- ---------------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
end;
$$;

-- Usage per account and day. Days before an account's first daily_activity row come from what was
-- already synced then (finished practice sessions and game reviews), so older use is not lost; the
-- two sources never cover the same day of one account, so nothing is counted twice.
create or replace function private.user_days(tz text)
returns table (user_id uuid, day date, visits bigint, openings bigint, trainings bigint, games bigint, analyses bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with started as (
    select a.user_id, min(a.day) as day from public.daily_activity a group by a.user_id
  ),
  older as (
    select s.user_id, (s.ended_at at time zone tz)::date as day, 1 as trainings, 0 as analyses from public.training_sessions s
    union all
    select g.user_id, (g.saved_at at time zone tz)::date, 0, 1 from public.game_reviews g
  )
  select a.user_id, a.day, sum(a.visits), sum(a.openings), sum(a.trainings), sum(a.games), sum(a.analyses)
  from public.daily_activity a
  group by a.user_id, a.day
  union all
  select o.user_id, o.day, 0, 0, sum(o.trainings), 0, sum(o.analyses)
  from older o left join started on started.user_id = o.user_id
  where started.day is null or o.day < started.day
  group by o.user_id, o.day;
$$;

revoke all on function private.require_admin() from public, anon, authenticated;
revoke all on function private.user_days(text) from public, anon, authenticated;

-- Headline numbers. "Active" = at least one real action (an opening, training, a game, an analysis);
-- "visitors" = opened the app. `tz` is the admin's IANA time zone, for "today" and sign-up days.
create or replace function public.admin_overview(tz text default 'UTC')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date;
  result jsonb;
begin
  perform private.require_admin();
  today := (now() at time zone tz)::date;
  with people as (
    select (u.created_at at time zone tz)::date as joined, u.email_confirmed_at is not null as confirmed from auth.users u
  ),
  days as (
    select d.*, (d.openings + d.trainings + d.games + d.analyses) > 0 as active from private.user_days(tz) d
  )
  select jsonb_build_object(
    'today', today,
    'users', (select jsonb_build_object(
      'total', count(*),
      'confirmed', count(*) filter (where confirmed),
      'newToday', count(*) filter (where joined = today),
      'new7', count(*) filter (where joined > today - 7),
      'new30', count(*) filter (where joined > today - 30)) from people),
    'active', (select jsonb_build_object(
      'today', count(distinct user_id) filter (where active and day = today),
      'last7', count(distinct user_id) filter (where active and day > today - 7),
      'last30', count(distinct user_id) filter (where active and day > today - 30),
      'visitorsToday', count(distinct user_id) filter (where day = today)) from days),
    'totals', (select jsonb_build_object(
      'visits', coalesce(sum(visits), 0),
      'openings', coalesce(sum(openings), 0),
      'trainings', coalesce(sum(trainings), 0),
      'games', coalesce(sum(games), 0),
      'analyses', coalesce(sum(analyses), 0)) from days)
  ) into result;
  return result;
end;
$$;

-- One row per day, oldest first, ending today; days without use are zeros.
create or replace function public.admin_daily(days integer default 30, tz text default 'UTC')
returns table (day date, signups bigint, visitors bigint, active bigint, visits bigint, openings bigint, trainings bigint, games bigint, analyses bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  today date;
begin
  perform private.require_admin();
  if days is null or days not between 1 and 365 then
    raise exception 'days must be between 1 and 365' using errcode = '22023';
  end if;
  today := (now() at time zone tz)::date;
  return query
  with span as (
    select today - offs as day from generate_series(0, admin_daily.days - 1) as offs
  ),
  joined as (
    select (u.created_at at time zone tz)::date as day, count(*) as signups from auth.users u group by 1
  ),
  used as (
    select d.day, count(distinct d.user_id) as visitors,
      count(distinct d.user_id) filter (where d.openings + d.trainings + d.games + d.analyses > 0) as active,
      sum(d.visits)::bigint as visits, sum(d.openings)::bigint as openings, sum(d.trainings)::bigint as trainings,
      sum(d.games)::bigint as games, sum(d.analyses)::bigint as analyses
    from private.user_days(tz) d where d.day > today - admin_daily.days group by d.day
  )
  select span.day, coalesce(joined.signups, 0), coalesce(used.visitors, 0), coalesce(used.active, 0), coalesce(used.visits, 0),
    coalesce(used.openings, 0), coalesce(used.trainings, 0), coalesce(used.games, 0), coalesce(used.analyses, 0)
  from span left join joined on joined.day = span.day left join used on used.day = span.day
  order by span.day;
end;
$$;

-- Accounts, a page at a time. `search` matches a part of the email or display name; `sort` is
-- 'recent' (last used first), 'newest' (last joined first) or 'email'. `matches` = all found rows.
create or replace function public.admin_users(search text default '', sort text default 'recent', page_size integer default 50, page_offset integer default 0, tz text default 'UTC')
returns table (
  id uuid, email text, display_name text, created_at timestamptz, confirmed boolean, last_sign_in_at timestamptz,
  last_day date, active_days bigint, visits bigint, openings bigint, trainings bigint, games bigint, analyses bigint, matches bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  wanted text := lower(btrim(coalesce(search, '')));
begin
  perform private.require_admin();
  if sort not in ('recent', 'newest', 'email') or page_size not between 1 and 200 or page_offset < 0 then
    raise exception 'invalid sort or page' using errcode = '22023';
  end if;
  return query
  with used as (
    select d.user_id, max(d.day) as last_day,
      count(*) filter (where d.openings + d.trainings + d.games + d.analyses > 0) as active_days,
      sum(d.visits)::bigint as visits, sum(d.openings)::bigint as openings, sum(d.trainings)::bigint as trainings,
      sum(d.games)::bigint as games, sum(d.analyses)::bigint as analyses
    from private.user_days(tz) d group by d.user_id
  )
  select u.id, u.email::text, p.display_name, u.created_at, u.email_confirmed_at is not null, u.last_sign_in_at,
    used.last_day, coalesce(used.active_days, 0), coalesce(used.visits, 0), coalesce(used.openings, 0), coalesce(used.trainings, 0),
    coalesce(used.games, 0), coalesce(used.analyses, 0), count(*) over ()
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join used on used.user_id = u.id
  where wanted = '' or position(wanted in lower(coalesce(u.email, ''))) > 0 or position(wanted in lower(coalesce(p.display_name, ''))) > 0
  order by
    case when sort = 'recent' then used.last_day end desc nulls last,
    case when sort = 'email' then lower(u.email) end asc nulls last,
    u.created_at desc, u.id
  limit page_size offset page_offset;
end;
$$;

revoke all on function public.admin_overview(text) from public, anon;
revoke all on function public.admin_daily(integer, text) from public, anon;
revoke all on function public.admin_users(text, text, integer, integer, text) from public, anon;
grant execute on function public.admin_overview(text) to authenticated;
grant execute on function public.admin_daily(integer, text) to authenticated;
grant execute on function public.admin_users(text, text, integer, integer, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- delete_my_data also deletes the usage numbers.
-- ---------------------------------------------------------------------------------------------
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
$$;
