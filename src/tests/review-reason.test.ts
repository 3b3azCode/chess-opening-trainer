import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'
import source from '@/review/review.classification.ts?raw'

/** Every sentence the classifier can build, taken from its source with sample values filled in. */
function sentences(): string[] {
  const verbs = [...source.matchAll(/'(is (?:a|an|almost) [^']+)'/g)].map((match) => match[1] ?? '')
  const plain = [...source.matchAll(/'([A-Z][^'\n]+\.)'/g)].map((match) => match[1] ?? '')
  const templates = [...source.matchAll(/`([A-Z][^`]+\.)`/g)].flatMap(([, text = '']) => {
    const filled = text.replace(/\$\{percent\(\w+\)\}/g, '12%').replace(/\$\{\(invested[^}]+\}/, '3.0')
    if (filled.includes('${verb}')) return verbs.map((verb) => filled.replace('${verb}', verb))
    const choice = /\$\{isTop \? '([^']+)' : '([^']+)'\}/.exec(filled)
    return choice === null ? [filled] : [choice[1] ?? '', choice[2] ?? ''].map((text) => filled.replace(choice[0], text))
  })
  return [...plain, ...templates]
}

describe('explanation of a reviewed move', () => {
  it('is shown in Arabic for every sentence the classifier can build', () => {
    const all = sentences()
    expect(all.length).toBeGreaterThanOrEqual(14)
    for (const sentence of all) {
      expect(sentence).not.toContain('${')
      expect(en.review.moves.reason(sentence)).toBe(sentence)
      expect(ar.review.moves.reason(sentence), sentence).not.toMatch(/[A-Za-z]|ليست الأفضل/)
    }
  })
})
