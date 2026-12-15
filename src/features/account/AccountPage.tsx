/** /account: profile (display name), connected chess usernames, password change and sign out. */
import { BadgeCheck, CircleAlert, LogOut } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { CHESS_USERNAME, DISPLAY_NAME_MAX, PASSWORD_MIN } from '@/cloud/auth.port'
import type { AuthErrorCode, ChessProvider } from '@/cloud/auth.port'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'
import { useMigrationStore } from '@/stores/migration.store'
import { syncNow, useSyncStore } from '@/stores/sync.store'
import { relativeTime } from '@/i18n/relative-time'
import { CloudGate, Field, Notice, PasswordField } from './AuthUi'

export function AccountPage() {
  return (
    <CloudGate>
      <Account />
    </CloudGate>
  )
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? `${parts[0]![0]}${parts[1]![0]}` : name.slice(0, 2)).toUpperCase()
}

function Account() {
  const { m } = useI18n()
  const p = m.auth.profile
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const profile = useAuthStore((state) => state.profile)
  if (user === null) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  const name = profile?.displayName ?? user.email
  const justReset = (location.state as { notice?: string } | null)?.notice === 'password-reset'

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-5 p-4 sm:p-6 lg:p-8" data-testid="account">
      <header className="flex items-center gap-4">
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary/15 text-lg font-extrabold text-secondary">
          {initialsOf(name)}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold sm:text-3xl">{p.title}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <bdi className="truncate" dir="ltr">
              {user.email}
            </bdi>
            {user.emailConfirmed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
                <SmoothIcon icon={BadgeCheck} className="size-3.5" /> {p.verified}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">
                <SmoothIcon icon={CircleAlert} className="size-3.5" /> {p.unverified}
              </span>
            )}
          </p>
        </div>
      </header>

      {justReset && <Notice tone="success">{m.auth.resetDone}</Notice>}
      <SyncSection />

      <Section title={p.profileHeading}>
        <DisplayNameForm saved={profile?.displayName ?? ''} />
      </Section>

      <Section title={p.chessHeading} hint={p.chessHint}>
        <div className="grid gap-4 sm:grid-cols-2">
          <ChessAccountForm provider="chesscom" label={p.chesscom} />
          <ChessAccountForm provider="lichess" label={p.lichess} />
        </div>
      </Section>

      <Section title={p.securityHeading}>
        <PasswordForm />
      </Section>

      <LocalDataSection />

      <Section title={p.sessionHeading} hint={p.sessionBody}>
        <PendingNote />
        <SignOutButton />
      </Section>
    </div>
  )
}

/** Sync status of the account on this device, with a manual Sync now. */
function SyncSection() {
  const { m, locale } = useI18n()
  const t = m.auth.sync
  const { status, lastSyncedAt, pendingSessions, error } = useSyncStore()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  const label =
    status === 'syncing'
      ? t.syncing
      : status === 'offline'
        ? t.offline
        : status === 'error'
          ? t.error(error === null ? '' : m.auth.errors[error])
          : status === 'pending'
            ? t.pending(pendingSessions)
            : status === 'synced'
              ? t.synced
              : t.off
  const tone = status === 'error' ? 'text-danger' : status === 'offline' || status === 'pending' ? 'text-warning' : status === 'synced' ? 'text-success' : 'text-fg-muted'
  return (
    <Section title={t.heading} hint={t.hint}>
      <div className="flex flex-wrap items-center justify-between gap-3" data-testid="sync-status" data-status={status}>
        <p className="text-sm" role="status">
          <span className={`font-semibold ${tone}`}>{label}</span>
          {lastSyncedAt !== null && <span className="block text-xs text-fg-subtle">{t.last(relativeTime(locale, Math.min(lastSyncedAt, now), now))}</span>}
        </p>
        <button type="button" onClick={() => void syncNow()} disabled={status === 'syncing' || status === 'off'} className={`${SMALL_BUTTON} border border-line bg-elevated hover:border-secondary/40`}>
          {t.now}
        </button>
      </div>
    </Section>
  )
}

/** Unsynced changes stay on this device after signing out; says so before the button. */
function PendingNote() {
  const { m } = useI18n()
  const pending = useSyncStore((state) => state.status === 'pending' || state.status === 'offline' || state.status === 'error')
  return pending ? <p className="mb-3 text-xs text-warning">{m.auth.sync.signOutPending}</p> : null
}

/** Status of this browser's guest data for the account, with a manual import. */
function LocalDataSection() {
  const { m } = useI18n()
  const t = m.auth.migration
  const local = useMigrationStore((state) => state.local)
  const decision = useMigrationStore((state) => state.decision)
  const reopen = useMigrationStore((state) => state.reopen)
  const empty = local === null || local.sessions + local.positions + local.lines === 0
  return (
    <Section title={t.sectionTitle}>
      <div className="flex flex-wrap items-center justify-between gap-3" data-testid="local-data">
        <p className="text-sm text-fg-muted">
          {empty ? t.sectionEmpty : decision === 'imported' ? t.sectionImported : decision === 'declined' ? t.sectionDeclined : t.sectionPending}
          {!empty && local !== null && <span className="block text-xs text-fg-subtle">{[t.sessions(local.sessions), t.positions(local.positions)].join(' · ')}</span>}
        </p>
        {!empty && decision !== 'imported' && (
          <button type="button" onClick={reopen} className={`${SMALL_BUTTON} border border-line bg-elevated hover:border-secondary/40`}>
            {t.importNow}
          </button>
        )}
      </div>
    </Section>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-panel p-5 shadow-sm" aria-label={title}>
      <h2 className="text-base font-bold">{title}</h2>
      {hint !== undefined && <p className="mt-1 text-sm text-fg-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

type SaveState = 'idle' | 'busy' | 'saved' | AuthErrorCode

function SaveFeedback({ state }: { state: SaveState }) {
  const { m } = useI18n()
  if (state === 'saved') return <Notice tone="success">{m.auth.profile.saved}</Notice>
  if (state === 'idle' || state === 'busy') return null
  return <Notice tone="error">{m.auth.errors[state]}</Notice>
}

const SMALL_BUTTON =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60'

function DisplayNameForm({ saved }: { saved: string }) {
  const { m } = useI18n()
  const save = useAuthStore((state) => state.saveDisplayName)
  const [value, setValue] = useState(saved)
  const [lastSaved, setLastSaved] = useState(saved)
  const [state, setState] = useState<SaveState>('idle')
  // The profile arrives after the first render (or changes after a save): update an untouched field.
  if (saved !== lastSaved) {
    setLastSaved(saved)
    if (value === lastSaved) setValue(saved)
  }
  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setState('busy')
    const result = await save(value)
    setState(result.ok ? 'saved' : result.error)
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-3" data-testid="display-name-form">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Field label={m.auth.displayName} hint={m.auth.profile.displayNameHint} autoComplete="nickname" maxLength={DISPLAY_NAME_MAX} value={value} onChange={(event) => setValue(event.target.value)} />
        </div>
        <button type="submit" disabled={state === 'busy' || value.trim() === saved} className={`${SMALL_BUTTON} bg-accent text-on-accent hover:bg-accent-hover sm:mb-[1.375rem]`}>
          {m.auth.profile.save}
        </button>
      </div>
      <SaveFeedback state={state} />
    </form>
  )
}

function ChessAccountForm({ provider, label }: { provider: ChessProvider; label: string }) {
  const { m } = useI18n()
  const saved = useAuthStore((state) => state.chessAccounts[provider] ?? '')
  const save = useAuthStore((state) => state.saveChessAccount)
  const [value, setValue] = useState(saved)
  const [lastSaved, setLastSaved] = useState(saved)
  const [state, setState] = useState<SaveState>('idle')
  const [invalid, setInvalid] = useState<string | null>(null)
  // A value loaded from the server after the first render replaces an untouched field.
  if (saved !== lastSaved) {
    setLastSaved(saved)
    if (value === lastSaved) setValue(saved)
  }
  const submit = async (next: string): Promise<void> => {
    const trimmed = next.trim()
    if (trimmed !== '' && !CHESS_USERNAME.test(trimmed)) {
      setInvalid(m.auth.validation.username)
      return
    }
    setInvalid(null)
    setState('busy')
    const result = await save(provider, trimmed)
    setState(result.ok ? 'saved' : result.error)
    if (result.ok) setValue(trimmed)
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit(value)
      }}
      className="flex flex-col gap-2"
      data-testid={`chess-${provider}`}
    >
      <Field label={label} autoComplete="off" spellCheck={false} dir="ltr" value={value} onChange={(event) => setValue(event.target.value)} error={invalid} />
      <div className="flex gap-2">
        <button type="submit" disabled={state === 'busy' || value.trim() === saved} className={`${SMALL_BUTTON} h-9 flex-1 bg-elevated text-fg hover:bg-line`}>
          {m.auth.profile.save}
        </button>
        {saved !== '' && (
          <button type="button" onClick={() => void submit('')} disabled={state === 'busy'} className={`${SMALL_BUTTON} h-9 border border-line text-fg-muted hover:text-danger`}>
            {m.auth.profile.remove}
          </button>
        )}
      </div>
      <SaveFeedback state={state} />
    </form>
  )
}

function PasswordForm() {
  const { m } = useI18n()
  const updatePassword = useAuthStore((state) => state.updatePassword)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [invalid, setInvalid] = useState<{ password?: string; confirm?: string }>({})
  const [state, setState] = useState<'idle' | 'busy' | 'done' | AuthErrorCode>('idle')
  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const problems = {
      password: password.length >= PASSWORD_MIN ? undefined : m.auth.validation.password(PASSWORD_MIN),
      confirm: confirm === password ? undefined : m.auth.validation.mismatch,
    }
    setInvalid(problems)
    if (problems.password !== undefined || problems.confirm !== undefined) return
    setState('busy')
    const result = await updatePassword(password)
    setState(result.ok ? 'done' : result.error)
    if (result.ok) {
      setPassword('')
      setConfirm('')
    }
  }
  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-3" data-testid="password-form">
      <div className="grid gap-3 sm:grid-cols-2">
        <PasswordField label={m.auth.newPassword} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} hint={m.auth.passwordHint(PASSWORD_MIN)} error={invalid.password} />
        <PasswordField label={m.auth.confirmPassword} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} error={invalid.confirm} />
      </div>
      {state === 'done' && <Notice tone="success">{m.auth.profile.passwordChanged}</Notice>}
      {state !== 'idle' && state !== 'busy' && state !== 'done' && <Notice tone="error">{m.auth.errors[state]}</Notice>}
      <div>
        <button type="submit" disabled={state === 'busy'} className={`${SMALL_BUTTON} border border-line bg-elevated hover:border-secondary/40`}>
          {m.auth.profile.changePassword}
        </button>
      </div>
    </form>
  )
}

function SignOutButton() {
  const { m } = useI18n()
  const navigate = useNavigate()
  const signOut = useAuthStore((state) => state.signOut)
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true)
        void signOut().then(() => navigate('/', { replace: true }))
      }}
      className={`${SMALL_BUTTON} border border-danger/40 text-danger hover:bg-danger/10`}
    >
      <SmoothIcon icon={LogOut} className="size-4 rtl:-scale-x-100" />
      {m.auth.signOut}
    </button>
  )
}
