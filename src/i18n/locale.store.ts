import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Locale = 'en' | 'ar'

export const LOCALES: readonly Locale[] = ['en', 'ar']

interface LocaleState {
  locale: Locale
  setLocale: (locale: Locale) => void
}

/** UI language. Its own storage key; "cot.ui" is left untouched. */
export const useLocaleStore = create<LocaleState>()(
  persist(
    (set) => ({
      locale: 'en',
      setLocale: (locale) => set({ locale }),
    }),
    { name: 'cot.locale' },
  ),
)

export function directionOf(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr'
}
