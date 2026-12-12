import { Loader2 } from 'lucide-react'
import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChessBackdrop } from '@/components/layout/ChessBackdrop'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { MobileNav } from '@/components/layout/MobileNav'
import { Sidebar } from '@/components/layout/Sidebar'
import { StreakCelebration, StreakFlame } from '@/components/layout/StreakFlame'
import { useDocumentLocale, useI18n } from '@/i18n'
import { MigrationPrompt } from '@/features/account/MigrationDialog'

/** Shown while a code-split section downloads (normally a fraction of a second). */
function PageLoader() {
  const { m } = useI18n()
  return (
    <div className="grid h-full place-items-center" role="status" aria-label={m.landing.gate.loadingPage}>
      <Loader2 className="size-6 animate-spin text-fg-subtle" aria-hidden="true" />
    </div>
  )
}

export function AppLayout() {
  // Keyed by path (not query), so a section change fades in but explorer URL updates do not.
  const { pathname } = useLocation()
  useDocumentLocale()
  return (
    <div className="flex h-full flex-col md:flex-row">
      <MobileNav />
      <Sidebar />
      <CommandPalette />
      <MigrationPrompt />
      <div className="relative min-h-0 min-w-0 flex-1 bg-app">
        {/* The flying pieces belong to Home; every other page has a plain background. */}
        {pathname === '/' && <ChessBackdrop />}
        <main className="relative h-full overflow-x-hidden overflow-y-auto">
          <div key={pathname} className="page-enter h-full">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
        <div className="pointer-events-none absolute inset-x-0 top-1.5 z-20 flex justify-center *:pointer-events-auto">
          <StreakFlame variant="floating" />
        </div>
        <StreakCelebration />
      </div>
    </div>
  )
}