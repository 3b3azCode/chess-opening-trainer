import { Outlet, useLocation } from 'react-router-dom'
import { ChessBackdrop } from '@/components/layout/ChessBackdrop'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { Sidebar } from '@/components/layout/Sidebar'
import { useDocumentLocale } from '@/i18n'

export function AppLayout() {
  // Keyed by path (not query), so a section change fades in but explorer URL updates do not.
  const { pathname } = useLocation()
  useDocumentLocale()
  return (
    <div className="flex h-full">
      <Sidebar />
      <CommandPalette />
      <div className="relative min-w-0 flex-1 bg-app">
        <ChessBackdrop />
        <main className="relative h-full overflow-auto">
          <div key={pathname} className="h-full animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}