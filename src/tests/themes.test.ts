/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BOARD_THEMES,
  DEFAULT_BOARD_THEME_ID,
  DEFAULT_PIECE_THEME_ID,
  HIGHLIGHT_PRECEDENCE,
  PIECE_CODES,
  PIECE_THEMES,
  fillColor,
  getBoardTheme,
  getPieceTheme,
  isPieceCode,
  pieceAssetUrl,
  pieceCode,
  resolveSquareHighlights,
} from '@/themes'

const svgFiles = import.meta.glob<string>('/public/pieces/*/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// Read from disk: vitest runs with css: false, so CSS imports are empty in tests.
const tokensCss = readFileSync(resolve(process.cwd(), 'src/styles/index.css'), 'utf8')

function cssToken(name: string): string | undefined {
  return new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})`).exec(tokensCss)?.[1]?.toLowerCase()
}

describe('piece themes', () => {
  it('cburnett is the default piece theme and modern stays registered', () => {
    expect(DEFAULT_PIECE_THEME_ID).toBe('cburnett')
    expect(getPieceTheme().id).toBe('cburnett')
    expect(Object.keys(PIECE_THEMES)).toEqual(['cburnett', 'modern', 'mpchess', 'rhosgfx'])
    expect(getPieceTheme('modern').id).toBe('modern')
  })

  it('resolves asset URLs through the theme base path', () => {
    expect(pieceAssetUrl(getPieceTheme(), 'wK')).toBe('/pieces/cburnett/wK.svg')
    expect(pieceAssetUrl(getPieceTheme(), 'bN')).toBe('/pieces/cburnett/bN.svg')
    expect(pieceAssetUrl(getPieceTheme('modern'), 'bN')).toBe('/pieces/modern/bN.svg')
  })

  it('records the expected licenses', () => {
    expect(getPieceTheme('cburnett').license.name).toBe('GNU General Public License v2.0 or later')
    expect(getPieceTheme('cburnett').license.licenseFile).toBe('pieces/cburnett/LICENSE.txt')
    expect(getPieceTheme('modern').license.name).toBe('Apache License 2.0')
    expect(getPieceTheme('modern').license.licenseFile).toBe('pieces/modern/LICENSE.txt')
  })

  it('has exactly 12 SVG files per theme folder', () => {
    for (const theme of Object.values(PIECE_THEMES)) {
      const files = Object.keys(svgFiles).filter((path) => path.startsWith(`/public/${theme.assetBasePath}/`))
      expect(files, theme.id).toHaveLength(12)
    }
  })

  describe.each(Object.values(PIECE_THEMES))('$id theme', (theme) => {
    it('maps all 12 pieces to distinct files', () => {
      expect(PIECE_CODES).toHaveLength(12)
      const files = PIECE_CODES.map((code) => theme.pieces[code])
      expect(new Set(files).size).toBe(12)
    })

    it('has complete license attribution', () => {
      const { license } = theme
      expect(license.author.length).toBeGreaterThan(0)
      expect(license.copyright.length).toBeGreaterThan(0)
      expect(license.sourceUrl).toMatch(/^https:\/\//)
      expect(license.licenseFile).toBe(`${theme.assetBasePath}/LICENSE.txt`)
    })

    it('every mapped asset exists locally and is a real SVG (not an HTML page)', () => {
      for (const code of PIECE_CODES) {
        const content = svgFiles[`/public/${theme.assetBasePath}/${theme.pieces[code]}`]
        expect(content, code).toBeDefined()
        expect(content).toMatch(/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/)
        expect(content).toContain('</svg>')
        expect(content).not.toMatch(/<html|<script/i)
      }
    })
  })
})

describe('piece codes', () => {
  it('builds codes from chess colors and piece symbols', () => {
    expect(pieceCode('w', 'k')).toBe('wK')
    expect(pieceCode('b', 'p')).toBe('bP')
  })

  it('validates codes', () => {
    expect(isPieceCode('wQ')).toBe(true)
    expect(isPieceCode('xQ')).toBe(false)
    expect(isPieceCode('wq')).toBe(false)
  })
})

describe('board themes', () => {
  it('the default board theme is registered', () => {
    expect(getBoardTheme().id).toBe(DEFAULT_BOARD_THEME_ID)
    expect(Object.keys(BOARD_THEMES)).toEqual(['green', 'brown', 'blue', 'gray'])
    for (const [id, theme] of Object.entries(BOARD_THEMES)) expect(theme.id).toBe(id)
  })

  it('square colors match the design tokens', () => {
    const theme = getBoardTheme()
    expect(cssToken('color-board-light')).toBe(theme.light)
    expect(cssToken('color-board-dark')).toBe(theme.dark)
  })

  it('defines every highlight and annotation color', () => {
    const theme = getBoardTheme()
    for (const fill of HIGHLIGHT_PRECEDENCE) expect(fillColor(theme, fill).length).toBeGreaterThan(0)
    expect(Object.keys(theme.squareMarkColors).sort()).toEqual(['blue', 'green', 'orange', 'red'])
  })
})

describe('resolveSquareHighlights', () => {
  it('applies precedence check > selected > lastMove on the same square', () => {
    const result = resolveSquareHighlights({
      selectedSquare: 'e1',
      lastMove: { from: 'd1', to: 'e1' },
      checkSquare: 'e1',
      legalTargets: [],
    })
    expect(result.get('e1')).toEqual({ fill: 'check' })
    expect(result.get('d1')).toEqual({ fill: 'lastMove' })
  })

  it('selected beats lastMove', () => {
    const result = resolveSquareHighlights({
      selectedSquare: 'e4',
      lastMove: { from: 'e2', to: 'e4' },
      checkSquare: null,
      legalTargets: [],
    })
    expect(result.get('e4')).toEqual({ fill: 'selected' })
  })

  it('legal markers combine with fills and capture rings win', () => {
    const result = resolveSquareHighlights({
      selectedSquare: 'a7',
      lastMove: { from: 'b7', to: 'b8' },
      checkSquare: null,
      legalTargets: [
        { to: 'a8', isCapture: false },
        { to: 'b8', isCapture: true },
        { to: 'b8', isCapture: true },
      ],
    })
    expect(result.get('a8')).toEqual({ marker: 'dot' })
    expect(result.get('b8')).toEqual({ fill: 'lastMove', marker: 'capture' })
    expect(result.get('a7')).toEqual({ fill: 'selected' })
  })

  it('returns nothing for an empty input', () => {
    const result = resolveSquareHighlights({
      selectedSquare: null,
      lastMove: null,
      checkSquare: null,
      legalTargets: [],
    })
    expect(result.size).toBe(0)
  })
})
