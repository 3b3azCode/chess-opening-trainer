import { useMemo } from 'react'
import { create } from 'zustand'
import { contentKey } from '@/openings/content-keys'
import type { ContentCatalog } from '@/openings/content-keys'
import type { MoveNote } from '@/openings/opening.types'
import { isolateLatin } from './bidi'
import { useLocaleStore } from './locale.store'
import type { Locale } from './locale.store'

/**
 * Translated opening content per locale and opening id; English is the source data itself. Each
 * catalog is its own chunk, downloaded only for that language (loadContent): an English visitor
 * never fetches the Arabic notes. The pages that show opening content load it before they render
 * (lazy-pages.ts), and AppLayout loads it when the language changes.
 */
const CATALOG_FILES: Readonly<Partial<Record<Locale, Readonly<Record<string, () => Promise<ContentCatalog>>>>>> = {
  ar: {
    'italian-game': () => import('@/openings/data/italian-game/i18n').then((module) => module.italianGameAr),
    'caro-kann': () => import('@/openings/data/caro-kann/i18n').then((module) => module.caroKannAr),
    'sicilian-najdorf': () => import('@/openings/data/sicilian-najdorf/i18n').then((module) => module.sicilianNajdorfAr),
  },
}

type Catalogs = Partial<Record<Locale, Readonly<Record<string, ContentCatalog>>>>

const useCatalogStore = create<{ catalogs: Catalogs }>(() => ({ catalogs: {} }))
const pending = new Map<Locale, Promise<void>>()

/** Downloads (once) every opening's catalog for a locale; resolves at once for English. */
export function loadContent(locale: Locale): Promise<void> {
  const files = CATALOG_FILES[locale]
  if (files === undefined) return Promise.resolve()
  let load = pending.get(locale)
  if (load === undefined) {
    load = Promise.all(Object.entries(files).map(async ([id, file]) => [id, await file()] as const)).then((entries) => {
      useCatalogStore.setState((state) => ({ catalogs: { ...state.catalogs, [locale]: Object.fromEntries(entries) } }))
    })
    // A failed download is retried next time; meanwhile the English text is shown.
    load.catch(() => pending.delete(locale))
    pending.set(locale, load)
  }
  return load
}

/** Re-renders the caller when a catalog arrives (for components that call contentText). */
export function useContentCatalogs(): Catalogs {
  return useCatalogStore((state) => state.catalogs)
}

export interface TranslatedNote {
  readonly text: string
  readonly plan?: string
  readonly threat?: string
  readonly warning?: string
  readonly motifs?: readonly string[]
}

export interface ContentText {
  /** Raw lookup: translated text for a content key, or the English fallback. */
  readonly t: (key: string, english: string) => string
  readonly openingName: (english: string) => string
  readonly openingDescription: (english: string) => string
  readonly objective: (index: number, english: string) => string
  readonly idea: (index: number, english: string) => string
  readonly sourceUsage: (source: { id: string; usage: string }) => string
  readonly categoryName: (category: { id: string; name: string }) => string
  readonly categoryDescription: (category: { id: string; description: string }) => string
  readonly variationName: (variation: { id: string; name: string }) => string
  readonly variationDescription: (variation: { id: string; description: string }) => string
  readonly lineName: (line: { id: string; name: string }) => string
  readonly endpointTitle: (line: { id: string; endpoint: { title: string } }) => string
  readonly endpointSummary: (line: { id: string; endpoint: { summary: string } }) => string
  readonly note: (note: MoveNote) => TranslatedNote
  readonly claim: (lineId: string, label: string, english: string) => string
  readonly motif: (english: string) => string
  readonly theme: (english: string) => string
}

export function contentText(locale: Locale, openingId: string): ContentText {
  const catalog = useCatalogStore.getState().catalogs[locale]?.[openingId]
  const translated = (key: string): string | undefined => {
    const text = catalog?.[key]
    return text === undefined ? undefined : isolateLatin(text)
  }
  const t = (key: string, english: string): string => translated(key) ?? english
  const optional = (key: string, english: string | undefined): string | undefined =>
    english === undefined ? undefined : t(key, english)
  return {
    t,
    openingName: (english) => t('opening.name', english),
    openingDescription: (english) => t('opening.description', english),
    objective: (index, english) => t(`opening.objectives.${index}`, english),
    idea: (index, english) => t(`opening.strategicIdeas.${index}`, english),
    sourceUsage: (source) => t(`source.${source.id}.usage`, source.usage),
    categoryName: (category) => t(`category.${category.id}.name`, category.name),
    categoryDescription: (category) => t(`category.${category.id}.description`, category.description),
    variationName: (variation) => t(`variation.${variation.id}.name`, variation.name),
    variationDescription: (variation) => t(`variation.${variation.id}.description`, variation.description),
    lineName: (line) => t(`line.${line.id}.name`, line.name),
    endpointTitle: (line) => t(`line.${line.id}.endpoint.title`, line.endpoint.title),
    endpointSummary: (line) => t(`line.${line.id}.endpoint.summary`, line.endpoint.summary),
    note: (note) => {
      const field = (name: 'text' | 'plan' | 'threat' | 'warning', english: string | undefined) =>
        optional(contentKey.noteField(note.lineId, note.label, name), english)
      const translated: TranslatedNote = {
        text: field('text', note.text) ?? note.text,
        ...(note.plan !== undefined && { plan: field('plan', note.plan)! }),
        ...(note.threat !== undefined && { threat: field('threat', note.threat)! }),
        ...(note.warning !== undefined && { warning: field('warning', note.warning)! }),
        ...(note.motifs !== undefined && { motifs: note.motifs.map((motif) => t(contentKey.motif(motif), motif)) }),
      }
      return translated
    },
    claim: (lineId, label, english) => t(contentKey.claim(lineId, label), english),
    motif: (english) => t(contentKey.motif(english), english),
    theme: (english) => t(contentKey.theme(english), english),
  }
}

/** Opening content (names, notes, endpoints, claims) in the current locale. */
export function useContent(openingId: string): ContentText {
  const locale = useLocaleStore((state) => state.locale)
  const catalogs = useContentCatalogs()
  return useMemo(() => contentText(locale, openingId), [locale, openingId, catalogs]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Every catalog, loaded, for the completeness test. */
export async function contentCatalogs(): Promise<Catalogs> {
  await Promise.all((Object.keys(CATALOG_FILES) as Locale[]).map(loadContent))
  return useCatalogStore.getState().catalogs
}
