-- Chess Opening Trainer, schema v1 (Phase 7.5).
--
-- Rules for every table:
-- - Owned by exactly one auth user (user_id, or id for profiles), deleted with the account.
-- - Row Level Security enabled AND forced; the only policies are "owner only" for the
--   `authenticated` role. `anon` has no privilege on any table.
-- - The owner column defaults to auth.uid() and the policies check it, so a client cannot write a
--   row for someone else even by sending another user_id.
-- - Size limits (check constraints) bound what one account can store.
-- - Immutable records (training sessions, game reviews) have no UPDATE policy: they are only
--   inserted (idempotently, by id) or deleted. Mutable records carry `revision` (bumped by a
--   trigger) and `updated_at` for conflict detection by the sync layer.
-- Stockfish never runs here: game_reviews only stores results computed in the browser, keyed by
-- the full analysis identity (engine build, settings, algorithm version).

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------
create or replace function public.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Profiles: one per auth user, created by trigger at sign-up.
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 40),
  revision bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');
begin
  insert into public.profiles (id, display_name)
  values (new.id, case when requested is null then null else left(requested, 40) end)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Settings: one row per user. `settings` holds the values, `field_updated_at` the time each field
-- last changed (ms since epoch), so two devices merge per field (newest wins).
-- ---------------------------------------------------------------------------------------------
create table public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  schema_version integer not null default 1,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 16384),
  field_updated_at jsonb not null default '{}'::jsonb check (jsonb_typeof(field_updated_at) = 'object' and octet_length(field_updated_at::text) <= 16384),
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Connected chess usernames (for game import). Public usernames only: no tokens, no passwords.
-- ---------------------------------------------------------------------------------------------
create table public.chess_accounts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider text not null check (provider in ('chesscom', 'lichess')),
  username text not null check (username ~ '^[A-Za-z0-9_-]{2,50}$'),
  revision bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

-- ---------------------------------------------------------------------------------------------
-- Training history: immutable session results (the SessionResult format, `payload_version`).
-- The event log of all progress: cards can always be rebuilt from it.
-- ---------------------------------------------------------------------------------------------
create table public.training_sessions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  opening_id text not null check (char_length(opening_id) between 1 and 100),
  mode text not null check (mode in ('learn', 'guided', 'drill', 'review')),
  ended_at timestamptz not null,
  payload_version integer not null check (payload_version >= 1),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 262144),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index training_sessions_user_ended on public.training_sessions (user_id, ended_at desc);

-- ---------------------------------------------------------------------------------------------
-- Spaced repetition: one card per opening position (transpositions share a card).
-- A snapshot of the client's PositionCard; `reviews` and `last_reviewed_at` order concurrent
-- versions. `card_version` is the client card format version.
-- ---------------------------------------------------------------------------------------------
create table public.position_cards (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null check (char_length(card_id) between 1 and 300),
  opening_id text not null check (char_length(opening_id) between 1 and 100),
  card_version integer not null check (card_version >= 1),
  card jsonb not null check (jsonb_typeof(card) = 'object' and octet_length(card::text) <= 16384),
  reviews integer not null default 0 check (reviews >= 0),
  last_reviewed_at timestamptz,
  due_at timestamptz,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);
create index position_cards_user_due on public.position_cards (user_id, due_at);

-- ---------------------------------------------------------------------------------------------
-- Mastery of lines: completions in practice and lessons finished in Learn. Counters only grow,
-- so the sync merges them with greatest().
-- ---------------------------------------------------------------------------------------------
create table public.line_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  line_key text not null check (char_length(line_key) between 1 and 300),
  completions integer not null default 0 check (completions >= 0),
  last_completed_at timestamptz,
  learned_at timestamptz,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, line_key)
);

-- ---------------------------------------------------------------------------------------------
-- Saved games (imported or pasted) and their explored variations.
-- ---------------------------------------------------------------------------------------------
create table public.saved_games (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_key text not null check (char_length(game_key) between 1 and 200),
  provider text not null check (provider in ('chesscom', 'lichess', 'pgn', 'sample')),
  content_hash text not null check (char_length(content_hash) between 1 and 100),
  pgn text not null check (octet_length(pgn) <= 131072),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 16384),
  played_at timestamptz,
  revision bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, game_key)
);
create index saved_games_user_played on public.saved_games (user_id, played_at desc);

create table public.game_variations (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_key text not null check (char_length(game_key) between 1 and 200),
  content_hash text not null check (char_length(content_hash) between 1 and 100),
  pgn text not null check (octet_length(pgn) <= 262144),
  client_updated_at timestamptz not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_key)
);

-- ---------------------------------------------------------------------------------------------
-- Game reviews: versioned analysis cache. Immutable; the key is the full analysis identity
-- (provider, game, content hash, engine name + build, search settings, algorithm version), so an
-- engine or algorithm change never reuses an old result.
-- ---------------------------------------------------------------------------------------------
create table public.game_reviews (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cache_key text not null check (char_length(cache_key) between 1 and 400),
  game_key text not null check (char_length(game_key) between 1 and 200),
  content_hash text not null check (char_length(content_hash) between 1 and 100),
  engine_name text not null check (char_length(engine_name) between 1 and 100),
  engine_build text not null check (char_length(engine_build) between 1 and 100),
  settings jsonb not null check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 4096),
  algorithm_version integer not null check (algorithm_version >= 1),
  result jsonb not null check (jsonb_typeof(result) = 'object' and octet_length(result::text) <= 1048576),
  saved_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (user_id, cache_key)
);
create index game_reviews_user_game on public.game_reviews (user_id, game_key);

-- ---------------------------------------------------------------------------------------------
-- Triggers: updated_at / revision on mutable tables.
-- ---------------------------------------------------------------------------------------------
create trigger touch_profiles before update on public.profiles for each row execute function public.touch_row();
create trigger touch_user_settings before update on public.user_settings for each row execute function public.touch_row();
create trigger touch_chess_accounts before update on public.chess_accounts for each row execute function public.touch_row();
create trigger touch_position_cards before update on public.position_cards for each row execute function public.touch_row();
create trigger touch_line_progress before update on public.line_progress for each row execute function public.touch_row();
create trigger touch_saved_games before update on public.saved_games for each row execute function public.touch_row();
create trigger touch_game_variations before update on public.game_variations for each row execute function public.touch_row();

-- ---------------------------------------------------------------------------------------------
-- Privileges and Row Level Security.
-- ---------------------------------------------------------------------------------------------
revoke all on public.profiles, public.user_settings, public.chess_accounts, public.training_sessions,
  public.position_cards, public.line_progress, public.saved_games, public.game_variations,
  public.game_reviews from anon, authenticated;

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.user_settings enable row level security;
alter table public.user_settings force row level security;
alter table public.chess_accounts enable row level security;
alter table public.chess_accounts force row level security;
alter table public.training_sessions enable row level security;
alter table public.training_sessions force row level security;
alter table public.position_cards enable row level security;
alter table public.position_cards force row level security;
alter table public.line_progress enable row level security;
alter table public.line_progress force row level security;
alter table public.saved_games enable row level security;
alter table public.saved_games force row level security;
alter table public.game_variations enable row level security;
alter table public.game_variations force row level security;
alter table public.game_reviews enable row level security;
alter table public.game_reviews force row level security;

-- Profiles: created by the trigger only; the owner reads and edits the display name.
grant select, update (display_name) on public.profiles to authenticated;
create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Mutable per-user tables: full CRUD on own rows.
grant select, insert, update, delete on public.user_settings, public.chess_accounts, public.position_cards,
  public.line_progress, public.saved_games, public.game_variations to authenticated;

create policy user_settings_own on public.user_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy chess_accounts_own on public.chess_accounts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy position_cards_own on public.position_cards for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy line_progress_own on public.line_progress for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy saved_games_own on public.saved_games for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy game_variations_own on public.game_variations for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Immutable tables: read, insert and delete own rows; no update.
grant select, insert, delete on public.training_sessions, public.game_reviews to authenticated;

create policy training_sessions_select_own on public.training_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy training_sessions_insert_own on public.training_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy training_sessions_delete_own on public.training_sessions for delete to authenticated using ((select auth.uid()) = user_id);
create policy game_reviews_select_own on public.game_reviews for select to authenticated using ((select auth.uid()) = user_id);
create policy game_reviews_insert_own on public.game_reviews for insert to authenticated with check ((select auth.uid()) = user_id);
create policy game_reviews_delete_own on public.game_reviews for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------------------------
-- Delete all of the caller's data (keeps the auth account; deleting the account itself needs
-- the service role and is done from the Supabase dashboard or a server function, never here).
-- SECURITY INVOKER: it runs under the caller's RLS, so it can only ever touch the caller's rows.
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
$$;

revoke all on function public.delete_my_data() from public, anon;
grant execute on function public.delete_my_data() to authenticated;
