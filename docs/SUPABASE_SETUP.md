# Supabase setup (accounts and cloud sync, Phase 7.5)

The app works without any of this: with no configuration it runs in guest mode and keeps
everything in the browser. These steps turn on accounts and sync.

## 1. Create the project (you, in the browser)

1. Sign in at https://supabase.com and create a new project (the free plan is enough).
2. Keep the database password somewhere safe. The app never needs it.

## 2. Apply the migrations

Every file in `supabase/migrations/` is one versioned migration, applied in name (timestamp)
order. Two ways to apply them:

- **SQL editor (no tools):** in the dashboard open SQL Editor, paste the content of each migration
  file in order, and run it.
- **Supabase CLI:** sign in with `npx supabase login`, run `npx supabase link --project-ref <ref>`,
  then `npx supabase db push`. The CLI asks for the database password. Type it yourself; never put it
  in a file of this repo.

Current files, in order:

1. `20261210120000_initial_schema.sql`: tables, RLS, profile trigger.
2. `20261211090000_merge_functions.sql`: merge-safe write functions used by the import and sync.
3. `20261211150000_settings_sync.sql`: newest-change-per-field settings sync.
4. `20261211180000_games_sync.sql`: reviewed games, analysis cache and variations sync.
5. `20261212150000_admin_usage.sql`: daily usage per account and the admin-only reports.
6. `20261217100000_puzzle_results.sql`: puzzle results per account (puzzle progress sync).
7. `20261218100000_line_learn_stage.sql`: the Learn stage of each line (learning flow redesign).

Apply only the ones you have not applied yet, in this order.

Never edit a migration that was already applied. Add a new file with a newer timestamp instead.

## 3. Configure Auth

Dashboard > Authentication:

- **Sign In / Providers > Email:** enabled, "Confirm email" ON (sign-up needs email verification).
- **URL Configuration:**
  - Site URL: the address you open the app at, for example `http://localhost:5173`.
  - Redirect URLs: add `http://localhost:5173/**` and `http://localhost:4173/**`. A Cloudflare
    quick tunnel gets a new random URL on every start. To use email links through it, add that URL
    too (or `https://*.trycloudflare.com/**`, which accepts any tunnel URL: only do this while testing).
- **Password requirements:** set the minimum length to 8 (the app asks for 8).
- Email links use the PKCE flow: a confirmation or reset link must be opened in the same browser
  that requested it.
- **The built-in email sender only writes to members of your Supabase organization, at most 2 emails per
  hour** (Supabase docs, read 2026-12-12). Anyone else cannot sign up until you configure your own SMTP. Turn
  off link tracking at that provider: it breaks the links.
- **Custom SMTP** (Authentication > Emails > Set up SMTP). The dashboard does not allow editing the email
  templates without it (seen 2026-12-12, Free plan). Without a domain, a separate Gmail account works for a
  small site: host `smtp.gmail.com`, port `465`, username and sender = the full Gmail address, password = a
  Google app password (needs 2-Step Verification). Type the password in the dashboard only, never in this
  project. Change to a mail service with your own domain when the site grows.
- **Email Templates** (after SMTP): paste the whole file into the message body (source view), set the subject and save.

  | Template | File | Subject |
  | --- | --- | --- |
  | Confirm sign up | `supabase/templates/confirm-signup.html` | `تأكيد بريدك - Confirm your email` |
  | Reset password | `supabase/templates/reset-password.html` | `تغيير كلمة المرور - Change your password` |

  Both are Arabic and English in one email, with no remote pictures. Supabase accepts at most 50,000 characters;
  `scripts/emails/build-emails.py` stops when an email is longer. Keep `{{ .ConfirmationURL }}` as it is:
  Supabase puts the personal link there. The app does not send the other emails in that list.

## 4. Connect the app

1. Copy `.env.example` to `.env.local` (gitignored).
2. Fill in, from Project Settings > API keys:
   - `VITE_SUPABASE_URL`: the project URL, `https://<ref>.supabase.co`.
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: the **publishable** key (`sb_publishable_...`) or the legacy
     `anon` key.
3. Restart `npm run dev`. From now on the app is members-only: visitors see the landing page and
   sign in to use it. Empty both values to go back to guest mode.

**Never** put a secret key (`sb_secret_...`) or the `service_role` key in any `VITE_` variable:
Vite bundles them into the public JavaScript. The app detects such a key and refuses it (guest
mode). The data is protected by Row Level Security, not by hiding the publishable key.

## 5. Choose the admin (optional)

The admin reports are closed to everyone until an account is added by hand. Sign up in the app first, then
run this in the SQL Editor with your own address:

```sql
insert into public.app_admins (user_id)
select id from auth.users where lower(email) = lower('you@example.com')
on conflict do nothing;

select u.email from public.app_admins a join auth.users u on u.id = a.user_id;
```

The second statement lists the admins: your address must be there. Reload the app: "Admin" appears in the
sidebar and opens `/admin`. To remove an admin:
`delete from public.app_admins where user_id = (select id from auth.users where lower(email) = lower('you@example.com'));`

## Security model (summary)

- Every table has RLS enabled and forced. The only policies say "owner only" for the
  `authenticated` role. `anon` has no privilege on any table.
- The owner column defaults to `auth.uid()` and the policies check it, so a client cannot write
  rows for another user.
- Training sessions and game reviews are immutable (insert / delete only).
- `daily_activity` holds numbers per day (visits, openings viewed, training, games, analyses), no contents.
- `app_admins` cannot be read or changed through the API by anyone. The `admin_*` functions check it and
  return emails, names, dates and usage numbers to admins only; never password hashes.
- `delete_my_data()` deletes the caller's data under the caller's own RLS. Deleting the auth
  account itself needs the service role and is done in the dashboard.
- Stockfish runs only in the browser. The database stores results, keyed by the full analysis
  identity (engine build, settings, algorithm version).
- The schema and every policy are tested on a real PostgreSQL in `src/tests/database-rls.test.ts`
  (PGlite with a small Supabase auth shim, `supabase/tests/auth-shim.sql`), so `npm test` needs
  no Docker and no network.
