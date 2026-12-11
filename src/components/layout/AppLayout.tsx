import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChessBackdrop } from '@/components/layout/ChessBackdrop'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { MobileNav } from '@/components/layout/MobileNav'
import { Sidebar } from '@/components/layout/Sidebar'
import { useDocumentLocale } from '@/i18n'
import { MigrationPrompt } from '@/features/account/MigrationDialog'
import { useAuthStore } from '@/stores/auth.store'
import { initSync } from '@/stores/sync.store'

export function AppLayout() {
  // Keyed by path (not query), so a section change fades in but explorer URL updates do not.
  const { pathname } = useLocation()
  useDocumentLocale()
  // Resolve the account session once (no-op in guest-only installations).
  useEffect(() => {
    void useAuthStore.getState().start()
  }, [])
  useEffect(() => initSync(), [])
  return (
    <div className="flex h-full flex-col md:flex-row">
      <MobileNav />
      <Sidebar />
      <CommandPalette />
      <MigrationPrompt />
      <div className="relative min-h-0 min-w-0 flex-1 bg-app">
        <ChessBackdrop />
        <main className="relative h-full overflow-x-hidden overflow-y-auto">
          <div key={pathname} className="page-enter h-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}