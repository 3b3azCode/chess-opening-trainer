import type { CSSProperties } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { NAV_GROUPS, NAV_ITEMS } from '@/app/navigation'
import type { NavItem } from '@/app/navigation'
import { AdminLink, DrawerAccount, MobileAccountButton } from '@/components/layout/AccountEntry'
import { NAV_ICON, navRow } from '@/components/layout/nav.styles'
import { NavTools } from '@/components/layout/NavTools'
import { Logo } from '@/components/ui/Logo'
import { useI18n } from '@/i18n'

/**
 * Below the md breakpoint the permanent sidebar is replaced by this compact top bar and a
 * navigation drawer. The drawer slides in from the inline start (left in LTR, right in RTL),
 * closes on navigation, Escape or a tap outside, keeps focus inside while open and returns it to
 * the menu button afterwards.
 */
export function MobileNav() {
  const { m, locale, dir } = useI18n()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)

  // Any navigation closes the drawer (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (open) {
      wasOpen.current = true
      const drawer = drawerRef.current
      ;(drawer?.querySelector<HTMLElement>('a[aria-current="page"]') ?? drawer?.querySelector<HTMLElement>('a, button'))?.focus()
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setOpen(false)
        if (event.key !== 'Tab' || drawerRef.current === null) return
        const items = [...drawerRef.current.querySelectorAll<HTMLElement>('a, button')]
        const first = items[0]
        const last = items.at(-1)
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }
    if (wasOpen.current) {
      wasOpen.current = false
      buttonRef.current?.focus()
    }
  }, [open])

  const current = NAV_ITEMS.find((item) => (item.path === '/' ? pathname === '/' : pathname.startsWith(item.path)))
  const title = current === undefined ? m.app.name : (m.nav[current.path]?.label ?? current.label)

  return (
    <>
      <header className="relative z-30 flex h-12 shrink-0 items-center gap-2 border-b border-line bg-sidebar/95 px-2 backdrop-blur md:hidden">
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? m.sidebar.closeMenu : m.sidebar.openMenu}
          aria-expanded={open}
          aria-controls="mobile-drawer"
          className="grid size-10 place-items-center rounded-lg text-fg transition-colors hover:bg-elevated"
        >
          <span aria-hidden="true" className={`hamburger ${open ? 'is-open' : ''}`}>
            <span />
            <span />
            <span />
          </span>
        </button>
        <NavLink to="/" className="flex min-w-0 items-center gap-2" aria-label={m.app.name}>
          <Logo size={26} className="shrink-0" />
        </NavLink>
        <p className="min-w-0 flex-1 truncate text-sm font-bold">{title}</p>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
          aria-label={locale === 'ar' ? 'بحث' : 'Search'}
          className="grid size-10 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-elevated hover:text-fg"
        >
          <Search className="size-[18px]" aria-hidden="true" />
        </button>
        <MobileAccountButton />
      </header>

      <div className={`fixed inset-0 z-40 overflow-hidden md:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
        <div
          className={`absolute inset-0 bg-black/55 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
          onClick={() => setOpen(false)}
        />
        <div
          id="mobile-drawer"
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label={m.sidebar.menu}
          inert={!open}
          dir={dir}
          className={`drawer absolute inset-y-0 start-0 flex w-[min(18rem,84vw)] flex-col side-panel overflow-hidden rounded-e-xl border-e border-line shadow-2xl ${open ? 'is-open' : ''}`}
        >
          <div className="flex shrink-0 items-center gap-2.5 px-5 pt-4 pb-3">
            <Logo size={28} className="shrink-0" />
            <span className="truncate text-base font-bold tracking-tight">{m.app.name}</span>
          </div>
          <DrawerLinks />
          <div className="shrink-0 border-t border-line p-3">
            <DrawerAccount />
            <NavTools className="mt-2" />
          </div>
        </div>
      </div>
    </>
  )
}

function DrawerLinks() {
  const { m } = useI18n()
  const byPath = (path: string): NavItem | undefined => NAV_ITEMS.find((item) => item.path === path)
  let index = 0
  const link = (item: NavItem) => {
    const text = m.nav[item.path]?.label ?? item.label
    const order = index++
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === '/'}
        style={{ '--i': order } as CSSProperties}
        className={({ isActive }) =>
          `drawer-item ${navRow(isActive, 'h-11 px-3')}`
        }
      >
        <item.icon className={NAV_ICON} strokeWidth={1.75} aria-hidden="true" />
        <span className="truncate">{text}</span>
      </NavLink>
    )
  }
  const home = byPath('/')
  const settings = byPath('/settings')
  return (
    <nav aria-label={m.sidebar.primary} className="flex flex-1 flex-col overflow-y-auto px-3 py-2">
      {home !== undefined && link(home)}
      {NAV_GROUPS.map((group) => (
        <div key={group.key}>
          <p className="px-3 pt-4 pb-1.5 text-xs font-medium text-fg-subtle">{m.sidebar.groups[group.key]}</p>
          <div className="flex flex-col gap-0.5">
            {group.paths
              .map(byPath)
              .filter((item): item is NavItem => item !== undefined)
              .map(link)}
          </div>
        </div>
      ))}
      <div className="mt-auto flex flex-col gap-0.5 pt-4">
        <AdminLink wide drawer />
        {settings !== undefined && link(settings)}
      </div>
    </nav>
  )
}
