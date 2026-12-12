/**
 * Account entry points. All render nothing when this installation has no cloud configuration
 * (guest-only), so no control appears that cannot work.
 */
import { ArrowRight, LogIn, ShieldCheck, UserRound } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'

function useAccountLabel(): { status: ReturnType<typeof useAuthStore.getState>['status']; name: string | null; initials: string } {
  const status = useAuthStore((state) => state.status)
  const user = useAuthStore((state) => state.user)
  const displayName = useAuthStore((state) => state.profile?.displayName ?? null)
  const name = user === null ? null : (displayName ?? user.email)
  const initials = name === null ? '' : name.trim().slice(0, 1).toUpperCase()
  return { status, name, initials }
}

function Avatar({ initials, size = 'size-7' }: { initials: string; size?: string }) {
  return (
    <span aria-hidden="true" className={`${size} grid shrink-0 place-items-center rounded-full bg-accent/20 text-xs font-extrabold text-accent`}>
      {initials}
    </span>
  )
}

const ITEM = 'relative flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium transition-colors'
const ACTIVE = 'bg-accent/12 text-fg'
const IDLE = 'text-fg-muted hover:bg-elevated/60 hover:text-fg'

/** Sidebar row above Settings: "Sign in", or the account name. */
export function SidebarAccount({ wide }: { wide: boolean }) {
  const { m } = useI18n()
  const { status, name, initials } = useAccountLabel()
  if (status === 'disabled' || status === 'loading') return null
  const signedIn = status === 'signed-in'
  const text = signedIn ? (name ?? m.auth.account) : m.auth.signIn
  return (
    <NavLink to={signedIn ? '/account' : '/login'} aria-label={signedIn ? `${m.auth.account}: ${text}` : text} title={text} data-testid="sidebar-account" className={({ isActive }) => `${ITEM} ${isActive ? ACTIVE : IDLE}`}>
      {signedIn ? <Avatar initials={initials} size="size-6" /> : <LogIn className="size-5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />}
      {wide && <span className="hidden truncate lg:inline">{text}</span>}
    </NavLink>
  )
}

/** Link to the admin dashboard (sidebar and phone drawer); only admins have it. */
export function AdminLink({ wide, drawer = false }: { wide: boolean; drawer?: boolean }) {
  const { m } = useI18n()
  const admin = useAuthStore((state) => state.admin)
  if (admin !== true) return null
  return (
    <NavLink to="/admin" aria-label={m.admin.nav} title={m.admin.nav} className={({ isActive }) => `${ITEM} ${drawer ? 'h-11' : ''} ${isActive ? ACTIVE : IDLE}`}>
      <ShieldCheck className="size-6 shrink-0 p-0.5" aria-hidden="true" />
      {wide && <span className={drawer ? 'truncate' : 'hidden truncate lg:inline'}>{m.admin.nav}</span>}
    </NavLink>
  )
}

/** Mobile top bar: a round account button. */
export function MobileAccountButton() {
  const { m } = useI18n()
  const { status, name, initials } = useAccountLabel()
  if (status === 'disabled' || status === 'loading') return null
  const signedIn = status === 'signed-in'
  return (
    <Link
      to={signedIn ? '/account' : '/login'}
      aria-label={signedIn ? `${m.auth.account}: ${name ?? ''}` : m.auth.signIn}
      data-testid="mobile-account"
      className="grid size-10 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-elevated hover:text-fg"
    >
      {signedIn ? <Avatar initials={initials} /> : <UserRound className="size-[18px]" aria-hidden="true" />}
    </Link>
  )
}

/** Mobile drawer: a full-width account row. */
export function DrawerAccount() {
  const { m } = useI18n()
  const { status, name, initials } = useAccountLabel()
  if (status === 'disabled' || status === 'loading') return null
  const signedIn = status === 'signed-in'
  return (
    <NavLink to={signedIn ? '/account' : '/login'} data-testid="drawer-account" className={({ isActive }) => `${ITEM} h-11 ${isActive ? ACTIVE : IDLE}`}>
      {signedIn ? <Avatar initials={initials} size="size-6" /> : <LogIn className="size-5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />}
      <span className="truncate">{signedIn ? (name ?? m.auth.account) : `${m.auth.signIn} · ${m.auth.signUp}`}</span>
    </NavLink>
  )
}

/** Home: invite guests to create an account; greet signed-in users. */
export function HomeAccountCard() {
  const { m } = useI18n()
  const { status, name, initials } = useAccountLabel()
  if (status === 'disabled' || status === 'loading') return null
  if (status === 'signed-in') {
    return (
      <Link to="/account" data-testid="home-account" className="lift flex items-center gap-3 rounded-xl border border-line bg-panel/80 p-4 text-sm hover:border-accent/40">
        <Avatar initials={initials} size="size-9" />
        <span className="min-w-0 flex-1 truncate font-semibold">{m.auth.entry.signedInAs(name ?? '')}</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent">
          {m.auth.entry.openAccount} <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
        </span>
      </Link>
    )
  }
  return (
    <section data-testid="home-account" className="flex flex-col gap-4 rounded-xl border border-line bg-panel/80 p-5 sm:flex-row sm:items-center">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
        <UserRound className="size-6" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-bold">{m.auth.entry.homeTitle}</h2>
        <p className="mt-1 text-sm text-fg-muted">{m.auth.entry.homeBody}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Link to="/signup" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-bold text-on-accent hover:bg-accent-hover">
          {m.auth.signUp}
        </Link>
        <Link to="/login" className="inline-flex h-10 items-center rounded-lg border border-line bg-elevated px-4 text-sm font-bold hover:border-accent/40">
          {m.auth.signIn}
        </Link>
      </div>
    </section>
  )
}
