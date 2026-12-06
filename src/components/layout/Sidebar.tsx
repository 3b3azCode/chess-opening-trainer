import { Crown, Languages, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Volume2, VolumeX } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { useI18n, useLocaleStore } from '@/i18n'
import { useSoundStore } from '@/stores/sound.store'
import { useUiStore } from '@/stores/ui.store'

const FOOTER_BUTTON =
  'mx-2 flex items-center gap-3 rounded-sm px-2.5 py-2 text-sm text-fg-subtle transition-colors hover:bg-panel hover:text-fg active:scale-95'

export function Sidebar() {
  const { m, locale, dir } = useI18n()
  const setLocale = useLocaleStore((s) => s.setLocale)
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const soundOn = useSoundStore((s) => s.enabled)
  const toggleSound = useSoundStore((s) => s.toggleSound)
  const SoundIcon = soundOn ? Volume2 : VolumeX
  // The sidebar sits on the right in RTL, so the panel icons mirror.
  const OpenIcon = dir === 'rtl' ? PanelRightOpen : PanelLeftOpen
  const CloseIcon = dir === 'rtl' ? PanelRightClose : PanelLeftClose
  const label = (text: string) => !collapsed && <span className="hidden lg:inline">{text}</span>

  return (
    <aside
      aria-label={m.sidebar.primary}
      className={`flex shrink-0 flex-col border-e border-line bg-sidebar transition-[width] duration-150 ${
        collapsed ? 'w-14' : 'w-14 lg:w-52'
      }`}
    >
      <div className="flex h-14 items-center gap-2 px-4">
        <Crown className="size-5 shrink-0 text-accent" aria-hidden="true" />
        {!collapsed && <span className="hidden truncate text-sm font-bold lg:inline">{m.app.name}</span>}
      </div>

      <nav className="flex-1 space-y-0.5 px-2 py-2">
        {NAV_ITEMS.map(({ path, label: fallback, icon: Icon }) => {
          const text = m.nav[path]?.label ?? fallback
          return (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              aria-label={text}
              title={text}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-sm px-2.5 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-elevated text-fg before:absolute before:inset-y-1.5 before:start-0 before:w-1 before:rounded-full before:bg-accent [&>svg]:text-accent'
                    : 'text-fg-muted hover:bg-panel hover:text-fg'
                }`
              }
            >
              <Icon className="size-5 shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
              {label(text)}
            </NavLink>
          )
        })}
      </nav>

      <button
        type="button"
        onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
        aria-label={`${m.sidebar.language}: ${m.sidebar.otherLanguage}`}
        title={`${m.sidebar.language}: ${m.sidebar.otherLanguage}`}
        lang={locale === 'ar' ? 'en' : 'ar'}
        className={FOOTER_BUTTON}
      >
        <Languages className="size-5 shrink-0 text-accent" aria-hidden="true" />
        {label(m.sidebar.otherLanguage)}
      </button>

      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        aria-label={m.sidebar.sound}
        title={soundOn ? m.sidebar.soundOnTitle : m.sidebar.soundOffTitle}
        className={FOOTER_BUTTON}
      >
        <SoundIcon className={`size-5 shrink-0 ${soundOn ? 'text-accent' : ''}`} aria-hidden="true" />
        {label(soundOn ? m.sidebar.soundOn : m.sidebar.soundOff)}
      </button>

      <button
        type="button"
        onClick={toggleSidebar}
        aria-label={collapsed ? m.sidebar.expand : m.sidebar.collapse}
        aria-expanded={!collapsed}
        className="m-2 hidden items-center gap-3 rounded-sm px-2.5 py-2 text-sm text-fg-subtle transition-colors hover:bg-panel hover:text-fg lg:flex"
      >
        {collapsed ? (
          <OpenIcon className="size-5 shrink-0" aria-hidden="true" />
        ) : (
          <>
            <CloseIcon className="size-5 shrink-0" aria-hidden="true" />
            <span>{m.sidebar.collapseShort}</span>
          </>
        )}
      </button>
    </aside>
  )
}
