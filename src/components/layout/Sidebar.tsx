import type { CSSProperties } from 'react'
import { Languages, Moon, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Sun, Volume2, VolumeX } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import type { NavItem } from '@/app/navigation'
import { PaletteHint } from '@/components/layout/CommandPalette'
import { Logo } from '@/components/ui/Logo'
import { useI18n, useLocaleStore } from '@/i18n'
import { useSoundStore } from '@/stores/sound.store'
import { useThemeStore, themeStore } from '@/stores/theme.store'
import { useUiStore } from '@/stores/ui.store'

/** Nav layout: Home on its own, then two labelled groups. Settings sits at the bottom. */
const GROUPS: readonly { key: 'train' | 'play'; paths: readonly string[] }[] = [
  { key: 'train', paths: ['/openings', '/learn', '/practice'] },
  { key: 'play', paths: ['/play', '/analysis', '/progress'] },
]

const TOOL =
  'grid size-9 shrink-0 place-items-center rounded-md border border-line text-fg-muted transition-colors hover:bg-elevated hover:text-fg'

export function Sidebar() {
  const { m, locale, dir } = useI18n()
  const setLocale = useLocaleStore((s) => s.setLocale)
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const soundOn = useSoundStore((s) => s.enabled)
  const toggleSound = useSoundStore((s) => s.toggleSound)
  const theme = useThemeStore((s) => s.theme)
  const SoundIcon = soundOn ? Volume2 : VolumeX
  const ThemeIcon = theme === 'dark' ? Sun : Moon
  // The sidebar sits on the right in RTL, so the panel icons mirror.
  const OpenIcon = dir === 'rtl' ? PanelRightOpen : PanelLeftOpen
  const CloseIcon = dir === 'rtl' ? PanelRightClose : PanelLeftClose
  const wide = !collapsed
  const byPath = (path: string): NavItem | undefined => NAV_ITEMS.find((item) => item.path === path)

  const link = (item: NavItem) => {
    const text = m.nav[item.path]?.label ?? item.label
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === '/'}
        aria-label={text}
        title={text}
        style={{ '--tint': item.tint } as CSSProperties}
        className={({ isActive }) =>
          `relative flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium transition-colors ${
            isActive ? 'bg-[color-mix(in_srgb,var(--tint)_13%,transparent)] text-fg before:absolute before:inset-y-2 before:start-0 before:w-[3px] before:rounded-full before:bg-[var(--tint)]' : 'text-fg-muted hover:bg-elevated/60 hover:text-fg'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <img src={item.image} alt="" draggable={false} className={`size-6 shrink-0 transition ${isActive ? '' : 'opacity-90 saturate-[.85]'}`} />
            {wide && <span className="hidden truncate lg:inline">{text}</span>}
          </>
        )}
      </NavLink>
    )
  }

  const heading = (text: string) =>
    wide ? <p className="hidden px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle lg:block">{text}</p> : <div className="my-3 border-t border-line" />

  const home = byPath('/')
  const settings = byPath('/settings')

  return (
    <aside
      aria-label={m.sidebar.primary}
      className={`flex shrink-0 flex-col border-e border-line bg-sidebar transition-[width] duration-200 ${collapsed ? 'w-[4.25rem]' : 'w-[4.25rem] lg:w-64'}`}
    >
      <div className="flex h-16 items-center gap-3 px-4">
        <Logo size={34} className="shrink-0" />
        {wide && <span className="hidden truncate text-base font-bold tracking-tight lg:inline">{m.app.name}</span>}
      </div>

      {wide && (
        <div className="px-3 pb-2">
          <PaletteHint label={locale === 'ar' ? 'بحث' : 'Search'} />
        </div>
      )}

      <nav className="flex flex-1 flex-col overflow-y-auto px-3 pb-2">
        {home !== undefined && <div className="pt-1">{link(home)}</div>}
        {GROUPS.map((group) => (
          <div key={group.key}>
            {heading(m.sidebar.groups[group.key])}
            <div className="flex flex-col gap-0.5">
              {group.paths.map((path) => byPath(path)).filter((item): item is NavItem => item !== undefined).map(link)}
            </div>
          </div>
        ))}
        <div className="mt-auto flex flex-col gap-0.5 pt-4">{settings !== undefined && link(settings)}</div>
      </nav>

      <div className={`flex gap-1.5 border-t border-line p-3 ${wide ? 'flex-col items-center lg:flex-row lg:justify-between' : 'flex-col items-center'}`}>
        <div className={`flex gap-1.5 ${wide ? 'flex-col lg:flex-row' : 'flex-col'}`}>
          <button
            type="button"
            onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
            aria-label={`${m.sidebar.language}: ${m.sidebar.otherLanguage}`}
            title={`${m.sidebar.language}: ${m.sidebar.otherLanguage}`}
            lang={locale === 'ar' ? 'en' : 'ar'}
            className={`${TOOL} ${wide ? 'lg:w-auto lg:gap-1.5 lg:px-2.5' : ''} lg:grid-flow-col`}
          >
            <Languages className="size-4" aria-hidden="true" />
            {wide && <span className="hidden text-xs font-semibold lg:inline">{m.sidebar.otherLanguage}</span>}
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
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? m.sidebar.expand : m.sidebar.collapse}
          aria-expanded={!collapsed}
          className="hidden size-9 shrink-0 place-items-center rounded-md text-fg-subtle transition-colors hover:bg-elevated hover:text-fg lg:grid"
        >
          {collapsed ? <OpenIcon className="size-[18px]" aria-hidden="true" /> : <CloseIcon className="size-[18px]" aria-hidden="true" />}
        </button>
      </div>
    </aside>
  )
}
