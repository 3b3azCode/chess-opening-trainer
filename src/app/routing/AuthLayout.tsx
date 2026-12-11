/** Shell for sign in, sign up and recovery pages: no app sidebar, the public header instead. */
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'
import { PublicControls } from '@/features/landing/PublicControls'
import { useDocumentLocale, useI18n } from '@/i18n'

export function AuthLayout() {
  const { m } = useI18n()
  const { pathname } = useLocation()
  useDocumentLocale()
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-app">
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
  )
}
