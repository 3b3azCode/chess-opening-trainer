/**
 * Entry gate for the application routes. With accounts configured the app is members-only:
 * a visitor sees the public landing page at "/" and is sent to sign in (keeping the intended
 * destination) from any other app URL. An installation without cloud configuration has no
 * accounts at all, so it keeps opening the app directly as a local guest (CLAUDE.md rule).
 * One gate element wraps every app route, so the app layout stays mounted across sections.
 */
import { Loader2 } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'
import { AppLayout } from './lazy-pages'
import { loginRedirect } from './redirects'

const LandingPage = lazy(() => import('@/features/landing/LandingPage').then((module) => ({ default: module.LandingPage })))

export function GateLoader() {
  const { m } = useI18n()
  return (
    <div className="grid h-full place-items-center bg-app" role="status" aria-label={m.landing.gate.loading}>
      <Loader2 className="size-6 animate-spin text-fg-subtle" aria-hidden="true" />
    </div>
  )
}

export function AppGate() {
  const status = useAuthStore((state) => state.status)
  const { pathname, search, hash } = useLocation()
  if (status === 'loading') return <GateLoader />
  if (status === 'guest') {
    if (pathname === '/') {
      return (
        <Suspense fallback={<GateLoader />}>
          <LandingPage />
        </Suspense>
      )
    }
    return <Navigate to={loginRedirect(pathname, search, hash)} replace />
  }
  // 'signed-in', or 'disabled' (guest-only installation): the app itself.
  return (
    <Suspense fallback={<GateLoader />}>
      <AppLayout />
    </Suspense>
  )
}
