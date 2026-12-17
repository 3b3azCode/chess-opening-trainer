import { useEffect } from 'react'
import { ar } from './messages.ar'
import { en } from './messages.en'
import type { Messages } from './messages.en'
import { loadContent } from './content'
import { directionOf, useLocaleStore } from './locale.store'
import type { Locale } from './locale.store'

export type { Messages } from './messages.en'
export type { Locale } from './locale.store'
export { LOCALES, directionOf, useLocaleStore } from './locale.store'

export const MESSAGES: Readonly<Record<Locale, Messages>> = { en, ar }

export interface I18n {
  readonly locale: Locale
  readonly dir: 'ltr' | 'rtl'
  readonly m: Messages
}

/** Current locale, text direction and message catalog. */
export function useI18n(): I18n {
  const locale = useLocaleStore((state) => state.locale)
  return { locale, dir: directionOf(locale), m: MESSAGES[locale] }
}

/** Keeps <html lang dir> in step with the locale (RTL layout for Arabic). */
export function useDocumentLocale(): void {
  const locale = useLocaleStore((state) => state.locale)
  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = directionOf(locale)
    // The opening content's translation for the new language (nothing to fetch for English).
    void loadContent(locale).catch(() => undefined)
  }, [locale])
}
