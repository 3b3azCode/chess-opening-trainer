import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'

export function AppLayout() {
  // Keyed by path (not query), so a section change fades in but explorer URL updates do not.
  const { pathname } = useLocation()
  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-auto bg-app">
        <div key={pathname} className="h-full animate-fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  )
}