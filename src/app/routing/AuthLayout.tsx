/**
 * Shell for sign in, sign up and recovery pages: no app sidebar. The form column carries the
 * public header; on wide screens a decorative showcase panel sits beside it.
 */
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'
import { AuthShowcase } from '@/features/landing/AuthShowcase'
import { PublicControls } from '@/features/landing/PublicControls'
import { useDocumentLocale, useI18n } from '@/i18n'

export function AuthLayout() {
  const { m } = useI18n()
  const { pathname } = useLocation()
  useDocumentLocale()
  return (
    <div className="grid h-full grid-cols-1 overflow-y-auto bg-app lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:overflow-hidden">
      <div className="flex min-h-full flex-col lg:overflow-y-auto">
        <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-5">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg font-semibold text-fg focus-visible:outline-2 focus-visible:outline-accent" aria-label={m.landing.nav.home}>
            <Logo size={32} />
            <span className="text-base tracking-tight">Opening Trainer</span>
          </Link>
          <PublicControls />
        </header>
        <main className="flex flex-1 flex-col">
          <div key={pathname} className="page-enter flex flex-1 flex-col">
            <Outlet />
          </div>
        </main>
      </div>
      <AuthShowcase variant={pathname.startsWith('/signup') ? 'signup' : 'login'} />
    </div>
  )
}
