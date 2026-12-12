/**
 * Synced settings (theme, language, sounds, background, board and arrow look) and the time each
 * was last changed on this device ("cot.settings.stamps"), for the newest-change-per-field sync
 * rule (Phase 7.5.4). The settings stores themselves are unchanged and keep their own keys.
 */
import type { SyncedSettings } from '@/cloud/migration'
import type { SettingStamps } from '@/cloud/sync'
import { SETTING_KEYS } from '@/cloud/sync'
import { useLocaleStore } from '@/i18n/locale.store'
import { useAnnotationStyleStore } from '@/stores/annotation-style.store'
import { backdropStore } from '@/stores/backdrop.store'
import { boardPrefsStore } from '@/stores/board-prefs.store'
import { useSoundStore } from '@/stores/sound.store'
import { themeStore } from '@/stores/theme.store'
import { parseAnnotationStyle, serializeAnnotationStyle } from '@/themes'

export const STAMPS_KEY = 'cot.settings.stamps'

export function readSettings(): Required<SyncedSettings> {
  return {
    theme: themeStore.getState().theme,
    locale: useLocaleStore.getState().locale,
    sound: useSoundStore.getState().enabled,
    backdrop: backdropStore.getState().enabled,
    ...boardPrefsStore.getState().prefs,
    annotations: serializeAnnotationStyle(useAnnotationStyleStore.getState().style),
  }
}

export function readStamps(): SettingStamps {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STAMPS_KEY) ?? '{}') as Record<string, unknown>
    const stamps: SettingStamps = {}
    for (const key of SETTING_KEYS) {
      const value = parsed[key]
      if (typeof value === 'number' && Number.isFinite(value)) stamps[key] = value
    }
    return stamps
  } catch {
    return {}
  }
}

export function writeStamps(stamps: SettingStamps): void {
  try {
    window.localStorage.setItem(STAMPS_KEY, JSON.stringify(stamps))
  } catch {
    // Storage unavailable: the field simply counts as never changed here.
  }
}

let applying = false

/** Applies values that came from the account (not stamped as local changes). */
export function applySettings(values: SyncedSettings): void {
  applying = true
  try {
    if (values.theme !== undefined) themeStore.getState().setTheme(values.theme)
    if (values.locale !== undefined) useLocaleStore.getState().setLocale(values.locale)
    if (values.sound !== undefined && values.sound !== useSoundStore.getState().enabled) useSoundStore.getState().toggleSound()
    if (values.backdrop !== undefined && values.backdrop !== backdropStore.getState().enabled) backdropStore.getState().toggle()
    const { prefs, setPrefs } = boardPrefsStore.getState()
    const next = {
      boardTheme: values.boardTheme ?? prefs.boardTheme,
      pieceTheme: values.pieceTheme ?? prefs.pieceTheme,
      coordinates: values.coordinates ?? prefs.coordinates,
      legalMoves: values.legalMoves ?? prefs.legalMoves,
    }
    setPrefs(next)
    const annotations = parseAnnotationStyle(values.annotations)
    if (annotations !== null) useAnnotationStyleStore.getState().setStyle(annotations)
  } finally {
    applying = false
  }
}

/**
 * Stamps every local change of a synced setting with the current time and reports it.
 * Returns the unsubscribe function.
 */
export function watchSettings(onLocalChange: () => void, now: () => number = Date.now): () => void {
  let previous = readSettings()
  const check = (): void => {
    const current = readSettings()
    const changed = SETTING_KEYS.filter((key) => current[key] !== previous[key])
    previous = current
    if (changed.length === 0 || applying) return
    const stamps = readStamps()
    for (const key of changed) stamps[key] = now()
    writeStamps(stamps)
    onLocalChange()
  }
  const stops = [themeStore.subscribe(check), useLocaleStore.subscribe(check), useSoundStore.subscribe(check), backdropStore.subscribe(check), boardPrefsStore.subscribe(check), useAnnotationStyleStore.subscribe(check)]
  return () => {
    for (const stop of stops) stop()
  }
}
