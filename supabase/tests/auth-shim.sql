-- TEST ONLY: the parts of a Supabase database that the migrations rely on, for running them on a
-- plain PostgreSQL (PGlite in Vitest). Never applied to a real project, where Supabase provides
-- these objects itself.
--
-- - Roles anon / authenticated (no BYPASSRLS) and service_role (BYPASSRLS), as on Supabase.
-- - auth.users with the columns the trigger reads.
-- - auth.uid(): the `sub` claim of the request JWT, read from the same settings PostgREST sets.
-- - Supabase's default privileges: every new table in public is granted to anon and authenticated
--   (the migrations must revoke them; the tests prove they do).
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  encrypted_password text not null default 'secret-hash',
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now()
);

create function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
