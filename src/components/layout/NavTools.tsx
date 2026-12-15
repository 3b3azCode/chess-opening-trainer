import { Languages, Moon, Sun, Volume2, VolumeX } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n, useLocaleStore } from '@/i18n'
import { useSoundStore } from '@/stores/sound.store'
import { themeStore, useThemeStore } from '@/stores/theme.store'

const TOOL =
  'flex h-9 min-w-9 grow items-center justify-center gap-1.5 rounded-sm text-fg-subtle outline-none transition-colors hover:bg-fg/8 hover:text-fg focus-visible:ring-2 focus-visible:ring-secondary'

/** Language, theme and sound in one bar. `labelClass` shows or hides the language name. */
export function NavTools({ className = '', labelClass = '', iconClass = 'size-4' }: { className?: string; labelClass?: string; iconClass?: string }) {
  const { m, locale } = useI18n()
  const setLocale = useLocaleStore((s) => s.setLocale)
  const soundOn = useSoundStore((s) => s.enabled)
  const toggleSound = useSoundStore((s) => s.toggleSound)
  const theme = useThemeStore((s) => s.theme)
  const SoundIcon = soundOn ? Volume2 : VolumeX
  const ThemeIcon = theme === 'dark' ? Sun : Moon
  const language = `${m.sidebar.language}: ${m.sidebar.otherLanguage}`
  return (
    <div className={`flex gap-0.5 rounded-md bg-fg/5 p-1 ${className}`}>
      <button type="button" onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')} aria-label={language} title={language} lang={locale === 'ar' ? 'en' : 'ar'} className={TOOL}>
        <SmoothIcon icon={Languages} className={`${iconClass} shrink-0`} />
        <span className={`text-xs font-semibold ${labelClass}`}>{m.sidebar.otherLanguage}</span>
      </button>
      <button type="button" onClick={() => themeStore.getState().toggle()} aria-label={m.sidebar.theme} title={theme === 'dark' ? m.sidebar.themeToLight : m.sidebar.themeToDark} className={TOOL}>
        <SmoothIcon icon={ThemeIcon} className={iconClass} />
      </button>
      <button type="button" onClick={toggleSound} aria-pressed={soundOn} aria-label={m.sidebar.sound} title={soundOn ? m.sidebar.soundOnTitle : m.sidebar.soundOffTitle} className={TOOL}>
        <SmoothIcon icon={SoundIcon} className={iconClass} />
      </button>
    </div>
  )
}
