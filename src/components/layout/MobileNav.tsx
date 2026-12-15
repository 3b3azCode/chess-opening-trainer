import type { CSSProperties } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Menu, Search, ShieldCheck, X } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { inNavigation, NAV_ITEMS } from '@/app/navigation'
import { DrawerAccount, MobileAccountButton } from '@/components/layout/AccountEntry'
import { navRow } from '@/components/layout/nav.styles'
import { NavTools } from '@/components/layout/NavTools'
import { Logo } from '@/components/ui/Logo'
import { useHideOnScroll } from '@/hooks/useHideOnScroll'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'

/** Sections with their own tab; the others are in the menu sheet. */
const TAB_PATHS: readonly string[] = ['/', '/openings', '/puzzles', '/analysis']

const TAB =
  'group flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-fg/60'
const TAB_ICON = 'grid h-8 w-14 place-items-center transition-[filter,scale] duration-200 group-active:scale-90'

const tabClass = (active: boolean): string => `${TAB} ${active ? 'text-secondary' : 'text-fg-muted'}`
const tabIconClass = (active: boolean): string => `${TAB_ICON} ${active ? 'tab-glow' : ''}`

/**
 * Below the md breakpoint the sidebar is replaced by the logo and page name over the page (no bar of their own) and a floating tab bar at the
 * bottom, within thumb reach, which slides away while the page is scrolled down. Its last tab opens a sheet with the other sections, the account and
 * the tools. The sheet closes on navigation, Escape or a tap outside, keeps focus inside while open
 * and returns it to the tab afterwards.
 */
export function MobileNav() {
  const { m, locale } = useI18n()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const hidden = useHideOnScroll(pathname) && !open
  const buttonRef = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)

  // Any navigation closes the sheet (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (open) {
      wasOpen.current = true
      const sheet = sheetRef.current
      ;(sheet?.querySelector<HTMLElement>('a[aria-current="page"]') ?? sheet?.querySelector<HTMLElement>('a, button'))?.focus()
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setOpen(false)
        if (event.key !== 'Tab' || sheetRef.current === null) return
        const items = [...sheetRef.current.querySelectorAll<HTMLElement>('a, button')]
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
  const extra: Readonly<Record<string, string>> = { '/admin': m.admin.nav, '/account': m.auth.account }
  const title = current === undefined ? (extra[pathname] ?? m.app.name) : (m.nav[current.path]?.label ?? current.label)
  const inSheet = current === undefined || !TAB_PATHS.includes(current.path)

  return (
    <>
      <header className="top-veil absolute inset-x-0 top-0 z-30 flex h-12 items-center gap-2 px-3 md:hidden">
        <Link to="/" className="flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-fg/60" aria-label={m.app.name}>
          <Logo size={28} />
        </Link>
        <p className="min-w-0 flex-1 truncate text-sm font-bold">{title}</p>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
          aria-label={locale === 'ar' ? 'بحث' : 'Search'}
          className="grid size-10 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-elevated hover:text-fg"
        >
          <SmoothIcon icon={Search} className="size-[18px]" />
        </button>
        <MobileAccountButton />
      </header>

      <nav
        aria-label={m.sidebar.primary}
        data-testid="tab-bar"
        data-hidden={hidden}
        className="tab-bar side-panel is-bar absolute inset-x-3 bottom-3 z-30 mx-auto flex h-20 max-w-md gap-0.5 rounded-[26px] border p-2 md:hidden"
      >
        {TAB_PATHS.map((path) => NAV_ITEMS.find((item) => item.path === path)).map(
          (item) =>
            item !== undefined && (
              <NavLink key={item.path} to={item.path} end={item.path === '/'} className={({ isActive }) => tabClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <span className={tabIconClass(isActive)}>
                      <SmoothIcon icon={item.icon} className="size-6" />
                    </span>
                    <span className="max-w-full truncate px-0.5">{m.nav[item.path]?.label ?? item.label}</span>
                  </>
                )}
              </NavLink>
            ),
        )}
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={m.sidebar.openMenu}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className={tabClass(inSheet)}
        >
          <span className={tabIconClass(inSheet)}>
            <SmoothIcon icon={Menu} className="size-6" />
          </span>
          <span className="max-w-full truncate px-0.5">{m.sidebar.menu}</span>
        </button>
      </nav>

      <div className={`fixed inset-0 z-40 overflow-hidden md:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-black/55 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} onClick={() => setOpen(false)} />
        <div
          id="mobile-menu"
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label={m.sidebar.menu}
          inert={!open}
          className={`sheet side-panel is-drawer absolute inset-x-0 bottom-0 mx-auto flex max-h-[85%] max-w-xl flex-col gap-3 overflow-y-auto rounded-t-[28px] border border-b-0 p-4 ${open ? 'is-open' : ''}`}
        >
          <div className="flex items-center justify-between ps-2">
            <h2 className="text-base font-bold">{m.sidebar.menu}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={m.sidebar.closeMenu} className="grid size-10 place-items-center rounded-full bg-fg/6 text-fg-muted outline-none transition-colors hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/60">
              <SmoothIcon icon={X} className="size-5" />
            </button>
          </div>
          <SheetLinks />
          <DrawerAccount />
          <NavTools iconClass="size-5" />
        </div>
      </div>
    </>
  )
}

function SheetLinks() {
  const { m } = useI18n()
  const admin = useAuthStore((state) => state.admin) === true
  const items: { path: string; label: string; icon: LucideIcon }[] = NAV_ITEMS.filter((item) => !TAB_PATHS.includes(item.path) && inNavigation(item.path)).map((item) => ({
    path: item.path,
    label: m.nav[item.path]?.label ?? item.label,
    icon: item.icon,
  }))
  if (admin) items.push({ path: '/admin', label: m.admin.nav, icon: ShieldCheck })
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map(({ path, label, icon: Icon }, index) => (
        <NavLink key={path} to={path} style={{ '--i': index } as CSSProperties} className={({ isActive }) => `sheet-item bg-fg/5 last:odd:col-span-2 ${navRow(isActive, 'h-14 px-3 sm:px-4')}`}>
          <SmoothIcon icon={Icon} className="size-[22px] shrink-0" />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </div>
  )
}
