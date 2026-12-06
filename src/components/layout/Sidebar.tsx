import { Crown, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { useUiStore } from '@/stores/ui.store'

export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)

  return (
    <aside
      aria-label="Primary"
      className={`flex shrink-0 flex-col border-r border-line bg-sidebar transition-[width] duration-150 ${
        collapsed ? 'w-14' : 'w-14 lg:w-52'
      }`}
    >
      <div className="flex h-14 items-center gap-2 px-4">
        <Crown className="size-5 shrink-0 text-accent" aria-hidden="true" />
        {!collapsed && (
          <span className="hidden truncate text-sm font-bold lg:inline">Opening Trainer</span>
        )}
      </div>

      <nav className="flex-1 space-y-0.5 px-2 py-2">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            aria-label={label}
            title={label}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-sm px-2.5 py-2 text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-elevated text-fg'
                  : 'text-fg-muted hover:bg-panel hover:text-fg'
              }`
            }
          >
            <Icon className="size-5 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="hidden lg:inline">{label}</span>}
          </NavLink>
        ))}
      </nav>

      <button
        type="button"
        onClick={toggleSidebar}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        className="m-2 hidden items-center gap-3 lg:flex rounded-sm px-2.5 py-2 text-sm text-fg-subtle transition-colors hover:bg-panel hover:text-fg"
      >
        {collapsed ? (
          <PanelLeftOpen className="size-5 shrink-0" aria-hidden="true" />
        ) : (
          <>
            <PanelLeftClose className="size-5 shrink-0" aria-hidden="true" />
            <span>Collapse</span>
          </>
        )}
      </button>
    </aside>
  )
}