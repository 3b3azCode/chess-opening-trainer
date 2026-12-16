import { Loader2 } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChessBackdrop } from '@/components/layout/ChessBackdrop'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { MobileNav } from '@/components/layout/MobileNav'
import { PaintBackdrop } from '@/components/layout/PaintBackdrop'
import { Sidebar } from '@/components/layout/Sidebar'
import { useDocumentLocale, useI18n } from '@/i18n'
import { MigrationPrompt } from '@/features/account/MigrationDialog'
import { useFocusStore } from '@/stores/focus.store'
import { useUiStore } from '@/stores/ui.store'

/** Shown while a code-split section downloads (normally a fraction of a second). */
function PageLoader() {
  const { m } = useI18n()
  return (
    <div className="grid h-full place-items-center" role="status" aria-label={m.landing.gate.loadingPage}>
      <SmoothIcon icon={Loader2} className="size-6 animate-spin text-fg-subtle" />
    </div>
  )
}

export function AppLayout() {
  // Keyed by path (not query), so a section change fades in but explorer URL updates do not.
  const { pathname } = useLocation()
  useDocumentLocale()
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  // Focus mode (a page's request): no navigation, the page gets the whole window.
  const focus = useFocusStore((s) => s.focus)
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-app md:flex-row">
      {/* Behind the glass sidebar too. The flying pieces belong to Home; other pages get painted strokes and a soft light. */}
      {focus ? null : pathname === '/' ? (
        <ChessBackdrop />
      ) : (
        <>
          <PaintBackdrop />
          <div className={`nav-light hidden md:block ${collapsed ? 'w-28' : 'w-28 lg:w-72'}`} aria-hidden="true" />
        </>
      )}
      {!focus && <MobileNav />}
      {!focus && <Sidebar />}
      <CommandPalette />
      <MigrationPrompt />
      <div className="relative min-h-0 min-w-0 flex-1">
        {/* Phones: the page scrolls behind the page name and the tab bar; the padding keeps both ends reachable
            (so the page wrapper must grow with its content there). */}
        <main className={`relative h-full overflow-x-hidden overflow-y-auto ${focus ? '' : 'max-md:scroll-pt-14 max-md:scroll-pb-28 max-md:pt-12 max-md:pb-[6.75rem]'}`}>
          <div key={pathname} className="page-enter h-full max-md:grid max-md:h-auto max-md:min-h-full max-md:grid-cols-1 max-md:[&>*]:w-full">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  )
}