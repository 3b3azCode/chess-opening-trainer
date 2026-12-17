import { describe, expect, it } from 'vitest'
import { isolateLatin, ltr } from '@/i18n/bidi'
import { contentCatalogs, contentText, loadContent } from '@/i18n/content'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'
import { collectContentStrings } from '@/openings/content-keys'
import { getAllRepertoires, getRepertoire } from '@/openings/repertoire.registry'

/** Leaf paths of a message catalog (functions count as leaves). */
function leafPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix]
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    typeof child === 'function' ? [`${prefix}${key}`] : leafPaths(child, `${prefix}${key}.`),
  )
}

const LATIN_LETTER = /[A-Za-z]/
const ARABIC_LETTER = /[؀-ۿ]/

describe('UI message catalogs', () => {
  it('Arabic implements every English message (and no extra ones)', () => {
    const enPaths = leafPaths(en).filter((path) => !path.startsWith('errors') && !path.startsWith('engine.errors'))
    const arPaths = leafPaths(ar).filter((path) => !path.startsWith('errors') && !path.startsWith('engine.errors'))
    expect(arPaths.sort()).toEqual(enPaths.sort())
  })

  it('Arabic maps every chess and engine error code', () => {
    expect(Object.keys(ar.errors ?? {}).sort()).toEqual(
      ['GAME_OVER', 'ILLEGAL_MOVE', 'INVALID_FEN', 'INVALID_INDEX', 'INVALID_NOTATION', 'INVALID_PGN', 'NOTHING_TO_REDO', 'NOTHING_TO_UNDO', 'NOT_LIVE', 'PROMOTION_REQUIRED', 'WRONG_TURN'].sort(),
    )
    expect(Object.keys(ar.engine.errors ?? {})).toHaveLength(8)
  })

  it('uses Arabic count forms', () => {
    expect(ar.detail.linesCount(1)).toBe('خط واحد')
    expect(ar.detail.linesCount(2)).toBe('خطان')
    expect(ar.detail.linesCount(5)).toBe('5 خطوط')
    expect(ar.detail.linesCount(14)).toBe('14 خط')
    expect(en.detail.linesCount(1)).toBe('1 line')
    expect(en.detail.linesCount(3)).toBe('3 lines')
  })
})

const CATALOGS = await contentCatalogs()

describe('opening content translations', () => {
  for (const repertoire of getAllRepertoires()) {
    const id = repertoire.opening.id
    const catalog = CATALOGS.ar?.[id]

    it(`${id}: Arabic covers exactly the content keys`, () => {
      expect(catalog).toBeDefined()
      const keys = [...collectContentStrings(repertoire.opening).keys()].sort()
      expect(Object.keys(catalog ?? {}).sort()).toEqual(keys)
    })

    it(`${id}: every Arabic entry is non-empty Arabic text`, () => {
      const empty = Object.entries(catalog ?? {}).filter(([, text]) => text.trim().length === 0 || !ARABIC_LETTER.test(text))
      expect(empty).toEqual([])
    })

    it(`${id}: SAN moves in the English text survive in the Arabic text`, () => {
      const source = collectContentStrings(repertoire.opening)
      const san = /\b\d+\.(?:\.\.)?[KQRBN]?[a-h]?x?[a-h][1-8][+#]?|\b[KQRBN][a-h]?x?[a-h][1-8][+#]?/g
      const missing: string[] = []
      for (const [key, english] of source) {
        const translated = catalog?.[key] ?? ''
        for (const move of english.match(san) ?? []) if (!translated.includes(move)) missing.push(`${key}: ${move}`)
      }
      expect(missing).toEqual([])
    })
  }

  it('loads the Arabic catalogs on demand, once, and nothing for English', async () => {
    await expect(loadContent('en')).resolves.toBeUndefined()
    const first = loadContent('ar')
    expect(loadContent('ar')).toBe(first)
    await first
  })

  it('falls back to English for the English locale and isolates Latin runs in Arabic', () => {
    const repertoire = getRepertoire('italian-game')!
    expect(contentText('en', 'italian-game').openingName(repertoire.opening.name)).toBe('Italian Game')
    const name = contentText('ar', 'italian-game').variationName({ id: 'italian.two-knights.knight-attack', name: '' })
    expect(name).toContain(ltr('4.Ng5'))
    expect(LATIN_LETTER.test(isolateLatin('بعد 1.e4 e5'))).toBe(true)
    expect(isolateLatin('بعد 1.e4 e5')).toBe(`بعد ${ltr('1.e4 e5')}`)
    expect(isolateLatin('خطأ: 7...Kg8??')).toBe(`خطأ: ${ltr('7...Kg8??')}`)
  })
})
