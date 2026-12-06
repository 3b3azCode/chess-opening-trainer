/**
 * Translatable text of an opening, as flat keys → English source text.
 * Translation catalogs (e.g. data/italian-game/i18n.ar.ts) must cover exactly these keys;
 * the completeness test enforces it. Node-compatible: only type imports.
 */
import type { OpeningDefinition } from '@/openings/opening.types'

export type ContentCatalog = Readonly<Record<string, string>>

export const contentKey = {
  noteField: (lineId: string, label: string, field: 'text' | 'plan' | 'threat' | 'warning') => `note.${lineId}.${label}.${field}`,
  claim: (lineId: string, label: string) => `claim.${lineId}.${label}`,
  motif: (motif: string) => `motif.${motif}`,
  theme: (theme: string) => `theme.${theme}`,
}

export function collectContentStrings(opening: OpeningDefinition): Map<string, string> {
  const out = new Map<string, string>()
  const add = (key: string, text: string | undefined): void => {
    if (text !== undefined) out.set(key, text)
  }
  add('opening.name', opening.name)
  add('opening.description', opening.description)
  opening.objectives.forEach((text, index) => add(`opening.objectives.${index}`, text))
  opening.strategicIdeas.forEach((text, index) => add(`opening.strategicIdeas.${index}`, text))
  for (const category of opening.categories) {
    add(`category.${category.id}.name`, category.name)
    add(`category.${category.id}.description`, category.description)
  }
  for (const source of opening.sources) add(`source.${source.id}.usage`, source.usage)
  for (const variation of opening.variations) {
    add(`variation.${variation.id}.name`, variation.name)
    add(`variation.${variation.id}.description`, variation.description)
    for (const theme of variation.strategicThemes) add(contentKey.theme(theme), theme)
    for (const line of variation.lines) {
      add(`line.${line.id}.name`, line.name)
      add(`line.${line.id}.endpoint.title`, line.endpoint.title)
      add(`line.${line.id}.endpoint.summary`, line.endpoint.summary)
      for (const [label, note] of Object.entries(line.notes ?? {})) {
        add(contentKey.noteField(line.id, label, 'text'), note.text)
        add(contentKey.noteField(line.id, label, 'plan'), note.plan)
        add(contentKey.noteField(line.id, label, 'threat'), note.threat)
        add(contentKey.noteField(line.id, label, 'warning'), note.warning)
        for (const motif of note.motifs ?? []) add(contentKey.motif(motif), motif)
      }
      for (const check of line.engineChecks ?? []) add(contentKey.claim(line.id, check.label), check.claim)
    }
  }
  return out
}
