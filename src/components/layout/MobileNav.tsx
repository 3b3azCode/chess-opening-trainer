import type { CSSProperties } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Languages, Moon, Search, Sun, Volume2, VolumeX } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { NAV_GROUPS, NAV_ITEMS } from '@/app/navigation'
import type { NavItem } from '@/app/navigation'
import { DrawerAccount, MobileAccountButton } from '@/components/layout/AccountEntry'
import { StreakFlame } from '@/components/layout/StreakFlame'
import { Logo } from '@/components/ui/Logo'
import { useI18n, useLocaleStore } from '@/i18n'
import { useSoundStore } from '@/stores/sound.store'
import { themeStore, useThemeStore } from '@/stores/theme.store'

const TOOL = 'grid size-10 place-items-center rounded-lg border border-line text-fg-muted transition-colors hover:bg-elevated hover:text-fg'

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
        <StreakFlame variant="bar" />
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
          className={`drawer absolute inset-y-0 start-0 flex w-[min(18rem,84vw)] flex-col border-e border-line bg-sidebar shadow-2xl ${open ? 'is-open' : ''}`}
        >
          <div className="flex h-12 items-center gap-2.5 border-b border-line px-4">
            <Logo size={28} className="shrink-0" />
            <span className="truncate text-base font-bold tracking-tight">{m.app.name}</span>
          </div>
          <DrawerLinks />
          <DrawerTools />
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
        style={{ '--tint': item.tint, '--i': order } as CSSProperties}
        className={({ isActive }) =>
          `drawer-item relative flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors ${
            isActive
              ? 'bg-[color-mix(in_srgb,var(--tint)_14%,transparent)] text-fg before:absolute before:inset-y-2.5 before:start-0 before:w-[3px] before:rounded-full before:bg-[var(--tint)]'
              : 'text-fg-muted hover:bg-elevated/60 hover:text-fg'
          }`
        }
      >
        <img src={item.image} alt="" draggable={false} className="size-6 shrink-0" />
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
          <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">{m.sidebar.groups[group.key]}</p>
          <div className="flex flex-col gap-0.5">
            {group.paths
              .map(byPath)
              .filter((item): item is NavItem => item !== undefined)
              .map(link)}
          </div>
        </div>
      ))}
      <div className="mt-auto flex flex-col gap-0.5 pt-4">
        <DrawerAccount />
        {settings !== undefined && link(settings)}
      </div>
    </nav>
  )
}

function DrawerTools() {
  const { m, locale } = useI18n()
  const setLocale = useLocaleStore((s) => s.setLocale)
  const soundOn = useSoundStore((s) => s.enabled)
  const toggleSound = useSoundStore((s) => s.toggleSound)
  const theme = useThemeStore((s) => s.theme)
  const SoundIcon = soundOn ? Volume2 : VolumeX
  const ThemeIcon = theme === 'dark' ? Sun : Moon
  return (
    <div className="flex items-center gap-2 border-t border-line p-3">
      <button
        type="button"
        onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
        aria-label={`${m.sidebar.language}: ${m.sidebar.otherLanguage}`}
        lang={locale === 'ar' ? 'en' : 'ar'}
        className={`${TOOL} w-auto flex-1 grid-flow-col gap-2 px-3`}
      >
        <Languages className="size-4" aria-hidden="true" />
        <span className="text-sm font-semibold">{m.sidebar.otherLanguage}</span>
      </button>
      <button
        type="button"
        onClick={() => themeStore.getState().toggle()}
        aria-label={m.sidebar.theme}
        title={theme === 'dark' ? m.sidebar.themeToLight : m.sidebar.themeToDark}
        className={TOOL}
      >
        <ThemeIcon className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        aria-label={m.sidebar.sound}
        title={soundOn ? m.sidebar.soundOnTitle : m.sidebar.soundOffTitle}
        className={`${TOOL} ${soundOn ? 'text-accent' : ''}`}
      >
        <SoundIcon className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}
