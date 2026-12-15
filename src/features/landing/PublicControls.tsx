import { Languages, Moon, Sun } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n, useLocaleStore } from '@/i18n'
import { themeStore, useThemeStore } from '@/stores/theme.store'

const BUTTON =
  'inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold text-fg-muted transition-colors hover:bg-fg/8 hover:text-fg focus-visible:outline-2 focus-visible:outline-secondary'

/** Language and theme switches for the public pages (the app keeps its own in the sidebar). */
export function PublicControls({ className = '' }: { className?: string }) {
  const { m, locale } = useI18n()
  const setLocale = useLocaleStore((state) => state.setLocale)
  const theme = useThemeStore((state) => state.theme)
  const ThemeIcon = theme === 'dark' ? Sun : Moon
  const c = m.landing.controls
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
        aria-label={`${c.language}: ${c.otherLanguage}`}
        lang={locale === 'ar' ? 'en' : 'ar'}
        className={BUTTON}
      >
        <SmoothIcon icon={Languages} className="size-4" />
        <span>{c.otherLanguage}</span>
      </button>
      <button
        type="button"
        onClick={() => themeStore.getState().toggle()}
        aria-label={c.theme}
        title={theme === 'dark' ? c.toLight : c.toDark}
        className={BUTTON}
      >
        <SmoothIcon icon={ThemeIcon} className="size-4" />
      </button>
    </div>
  )
}
