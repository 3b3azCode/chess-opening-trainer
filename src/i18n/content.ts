import { useMemo } from 'react'
import { contentKey } from '@/openings/content-keys'
import type { ContentCatalog } from '@/openings/content-keys'
import { caroKannAr } from '@/openings/data/caro-kann/i18n'
import { italianGameAr } from '@/openings/data/italian-game/i18n'
import type { MoveNote } from '@/openings/opening.types'
import { isolateLatin } from './bidi'
import { useLocaleStore } from './locale.store'
import type { Locale } from './locale.store'

/** Translated opening content per locale and opening id. English is the source data itself. */
const CATALOGS: Readonly<Partial<Record<Locale, Readonly<Record<string, ContentCatalog>>>>> = {
  ar: { 'italian-game': italianGameAr, 'caro-kann': caroKannAr },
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
  const catalog = CATALOGS[locale]?.[openingId]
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
  return useMemo(() => contentText(locale, openingId), [locale, openingId])
}

/** Every catalog, for the completeness test. */
export function contentCatalogs(): typeof CATALOGS {
  return CATALOGS
}
