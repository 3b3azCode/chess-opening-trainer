/**
 * App pages that visitors may use without an account (see PUBLIC_APP_PATHS): the landing page's
 * look and top bar around the page, and none of the app's sidebar, command palette or dialogs.
 */
import { Loader2 } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChessBackdrop } from '@/components/layout/ChessBackdrop'
import { useDocumentLocale, useI18n } from '@/i18n'
import { useReviewStore } from '@/review/review.store'
import { LandingNav } from './LandingNav'

export function PublicAppLayout() {
  const { m } = useI18n()
  const { pathname } = useLocation()
  useDocumentLocale()
  // Next to a board only the soft lights stay: the moving pieces would take time from Stockfish.
  const reviewing = useReviewStore((state) => state.game !== null)
  const board = reviewing || pathname.startsWith('/analysis/free')
  return (
    <div className="landing relative h-full overflow-hidden bg-app" data-testid="public-app">
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        <ChessBackdrop pieces={!board} />
      </div>
      <a href="#main" className="sr-only z-50 rounded-full bg-secondary px-4 py-2 font-semibold text-on-secondary focus:not-sr-only focus:fixed focus:top-3 focus:start-3">
        {m.landing.nav.skip}
      </a>
      <div className="relative z-10 flex h-full flex-col">
        <LandingNav scrolled />
        <main id="main" tabIndex={-1} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto outline-none">
          <div key={pathname} className="page-enter h-full">
            <Suspense
              fallback={
                <div className="grid h-full place-items-center" role="status" aria-label={m.landing.gate.loadingPage}>
                  <SmoothIcon icon={Loader2} className="size-6 animate-spin text-fg-subtle" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}
