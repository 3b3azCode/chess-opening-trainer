import { Outlet, useLocation } from 'react-router-dom'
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
      <main className="min-w-0 flex-1 overflow-auto bg-app">
        <div key={pathname} className="h-full animate-fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  )
}