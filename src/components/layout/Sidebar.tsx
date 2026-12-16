import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { NAV_GROUPS, NAV_ITEMS } from '@/app/navigation'
import type { NavItem } from '@/app/navigation'
import { AdminLink, SidebarAccount } from '@/components/layout/AccountEntry'
import { PaletteHint } from '@/components/layout/CommandPalette'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { sidebarIcon, sidebarRow } from '@/components/layout/nav.styles'
import { NavTools } from '@/components/layout/NavTools'
import { Logo } from '@/components/ui/Logo'
import { useI18n } from '@/i18n'
import { useUiStore } from '@/stores/ui.store'

/** Floating navigation panel. Icons only when collapsed, and always between md and lg. */
export function Sidebar() {
  const { m, locale, dir } = useI18n()
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  // The sidebar sits on the right in RTL, so the panel icons mirror.
  const OpenIcon = dir === 'rtl' ? PanelRightOpen : PanelLeftOpen
  const CloseIcon = dir === 'rtl' ? PanelRightClose : PanelLeftClose
  const wide = !collapsed
  const byPath = (path: string): NavItem | undefined => NAV_ITEMS.find((item) => item.path === path)

  const link = (item: NavItem) => {
    const text = m.nav[item.path]?.label ?? item.label
    return (
      <NavLink key={item.path} to={item.path} end={item.path === '/'} aria-label={text} title={text} className={({ isActive }) => sidebarRow(isActive, wide)}>
        <SmoothIcon icon={item.icon} className={sidebarIcon(wide)} />
        {wide && <span className="hidden truncate lg:inline">{text}</span>}
      </NavLink>
    )
  }

  const heading = (text: string) => (
    <>
      {wide && <p className="hidden px-3.5 pt-5 pb-1.5 text-[13px] font-medium text-fg-subtle lg:block [@media(max-height:780px)]:pt-3">{text}</p>}
      <div className={`mx-2 my-3 border-t border-fg/10 [@media(max-height:780px)]:my-2 ${wide ? 'lg:hidden' : ''}`} />
    </>
  )

  const home = byPath('/')
  const settings = byPath('/settings')

  return (
    <aside
      aria-label={m.sidebar.primary}
      className={`side-panel relative z-10 my-3 ms-3 hidden shrink-0 flex-col overflow-hidden rounded-xl border transition-[width] duration-200 md:flex ${collapsed ? 'w-20' : 'w-20 lg:w-64 2xl:w-72'}`}
    >
      <div className={`flex shrink-0 items-center gap-2.5 px-3 pt-3.5 pb-3 ${wide ? 'justify-center lg:justify-start' : 'flex-col'}`}>
        <Logo size={wide ? 40 : 36} className="shrink-0" />
        {wide && <span className="hidden min-w-0 flex-1 truncate text-[17px] font-bold tracking-tight lg:inline">{m.app.name}</span>}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? m.sidebar.expand : m.sidebar.collapse}
          title={collapsed ? m.sidebar.expand : m.sidebar.collapse}
          aria-expanded={!collapsed}
          className="hidden size-9 shrink-0 place-items-center rounded-md text-fg-subtle outline-none transition-colors hover:bg-fg/8 hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/60 lg:grid"
        >
          {collapsed ? <SmoothIcon icon={OpenIcon} className="size-[18px]" /> : <SmoothIcon icon={CloseIcon} className="size-[18px]" />}
        </button>
      </div>

      {wide && (
        <div className="shrink-0 px-3 pb-3">
          <PaletteHint label={locale === 'ar' ? 'بحث' : 'Search'} />
        </div>
      )}

      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pt-0.5 pb-3">
        {home !== undefined && link(home)}
        {NAV_GROUPS.map((group) => (
          <div key={group.key}>
            {heading(m.sidebar.groups[group.key])}
            <div className="flex flex-col gap-0.5">
              {group.paths.map((path) => byPath(path)).filter((item): item is NavItem => item !== undefined).map(link)}
            </div>
          </div>
        ))}
        <div className="mt-auto flex flex-col gap-0.5 pt-4">
          <AdminLink wide={wide} />
          {settings !== undefined && link(settings)}
        </div>
      </nav>

      <div className="flex shrink-0 flex-col gap-2 border-t border-fg/8 p-3">
        <SidebarAccount wide={wide} />
        <NavTools className={wide ? 'flex-col lg:flex-row' : 'flex-col'} labelClass={wide ? 'hidden lg:inline' : 'hidden'} iconClass={wide ? 'size-5 lg:size-[18px]' : 'size-5'} />
      </div>
    </aside>
  )
}
