import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/app/App'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { settingsFromRow } from '@/cloud/cloud.rows'
import { SETTING_KEYS } from '@/cloud/migration'
import { useLocaleStore } from '@/i18n'
import { ANNOTATIONS_KEY, useAnnotationStyleStore } from '@/stores/annotation-style.store'
import { BOARD_PREFS_KEY, DEFAULT_BOARD_PREFS, boardPrefsStore, parseBoardPrefs } from '@/stores/board-prefs.store'
import { applySettings, readSettings, readStamps, watchSettings } from '@/stores/settings-stamps'
import { themeStore } from '@/stores/theme.store'
import { BOARD_THEMES, DEFAULT_ANNOTATION_STYLE, parseAnnotationStyle, serializeAnnotationStyle } from '@/themes'

beforeAll(preloadAppRoutes)

const resetAll = (): void => {
  act(() => {
    boardPrefsStore.getState().setPrefs(DEFAULT_BOARD_PREFS)
    useAnnotationStyleStore.getState().resetStyle()
    useLocaleStore.getState().setLocale('en')
    themeStore.getState().setTheme('dark')
  })
  window.localStorage.clear()
}
beforeEach(resetAll)
afterEach(resetAll)

const openSettings = () =>
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <App />
    </MemoryRouter>,
  )

const previewImages = (): string[] =>
  [...screen.getByRole('region', { name: 'Live preview' }).querySelectorAll('[style*="/pieces/"], img, image')].map((node) => node.outerHTML)

describe('stored board preferences', () => {
  it('keeps valid fields and replaces damaged ones with the defaults', () => {
    expect(parseBoardPrefs('{"boardTheme":"blue","pieceTheme":"nope","coordinates":false,"legalMoves":"yes"}')).toEqual({
      boardTheme: 'blue', pieceTheme: 'cburnett', coordinates: false, legalMoves: true,
    })
    for (const text of [null, 'null', '{', '[]', '"x"', '{"boardTheme":"toString"}']) expect(parseBoardPrefs(text)).toEqual(DEFAULT_BOARD_PREFS)
  })
})

describe('stored annotation style', () => {
  it('round-trips the editable fields', () => {
    const style = { ...DEFAULT_ANNOTATION_STYLE, colors: { ...DEFAULT_ANNOTATION_STYLE.colors, red: '#ff00aa' }, opacity: 0.5 }
    expect(parseAnnotationStyle(serializeAnnotationStyle(style))).toEqual(style)
  })

  it('rejects junk and unsafe colors, and clamps numbers', () => {
    for (const text of [null, 4, '', '{', 'null', '[]']) expect(parseAnnotationStyle(text)).toBeNull()
    const parsed = parseAnnotationStyle('{"green":"url(x)","blue":"#123456","opacity":99}')
    expect(parsed?.colors.green).toBe(DEFAULT_ANNOTATION_STYLE.colors.green)
    expect(parsed?.colors.blue).toBe('#123456')
    expect(parsed?.opacity).toBe(1)
  })
})

describe('settings sync fields', () => {
  it('every synced field is read here and survives the account row', () => {
    const local = readSettings()
    expect(Object.keys(local).sort()).toEqual([...SETTING_KEYS].sort())
    expect(settingsFromRow({ settings: local })).toEqual(local)
  })

  it('drops unusable values from the account', () => {
    expect(settingsFromRow({ settings: { boardTheme: 'pink', pieceTheme: 3, coordinates: 'no', annotations: '{' } })).toEqual({})
  })

  it('stamps only the field that changed, and nothing when the account applies values', () => {
    const changed = vi.fn()
    const stop = watchSettings(changed, () => 42)
    boardPrefsStore.getState().setPrefs({ boardTheme: 'gray' })
    expect(readStamps()).toEqual({ boardTheme: 42 })
    applySettings({ pieceTheme: 'modern', annotations: serializeAnnotationStyle({ ...DEFAULT_ANNOTATION_STYLE, opacity: 0.4 }) })
    stop()
    expect(boardPrefsStore.getState().prefs).toEqual({ ...DEFAULT_BOARD_PREFS, boardTheme: 'gray', pieceTheme: 'modern' })
    expect(useAnnotationStyleStore.getState().style.opacity).toBe(0.4)
    expect(readStamps()).toEqual({ boardTheme: 42 })
    expect(changed).toHaveBeenCalledTimes(1)
  })
})

describe('Settings page', () => {
  it('changes the board colors and piece set, saves them and shows them on the preview', () => {
    openSettings()
    const colors = screen.getByRole('group', { name: 'Board colors' })
    expect(within(colors).getAllByRole('radio')).toHaveLength(Object.keys(BOARD_THEMES).length)
    const before = previewImages()
    expect(before.length).toBeGreaterThan(0)
    fireEvent.click(within(colors).getByRole('radio', { name: 'Blue' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Modern' }))
    expect(within(colors).getByRole('radio', { name: 'Blue' })).toBeChecked()
    expect(previewImages()).not.toEqual(before)
    expect(JSON.parse(window.localStorage.getItem(BOARD_PREFS_KEY) ?? '')).toEqual({ ...DEFAULT_BOARD_PREFS, boardTheme: 'blue', pieceTheme: 'modern' })
  })

  it('edits and resets the arrow style', () => {
    openSettings()
    fireEvent.change(screen.getByLabelText('Red'), { target: { value: '#ff00aa' } })
    fireEvent.change(screen.getByRole('slider', { name: 'Opacity' }), { target: { value: '0.5' } })
    const stored = parseAnnotationStyle(window.localStorage.getItem(ANNOTATIONS_KEY))
    expect(stored?.colors.red).toBe('#ff00aa')
    expect(stored?.opacity).toBe(0.5)
    fireEvent.click(screen.getByRole('button', { name: 'Reset arrows and circles' }))
    expect(useAnnotationStyleStore.getState().style).toEqual(DEFAULT_ANNOTATION_STYLE)
  })

  it('switches theme and language', () => {
    openSettings()
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(themeStore.getState().theme).toBe('light')
    fireEvent.click(screen.getByRole('radio', { name: 'العربية' }))
    expect(screen.getByRole('heading', { level: 1, name: 'الإعدادات' })).toBeInTheDocument()
    // The page is right-to-left, the board never is (its squares would mirror under the arrows).
    expect(screen.getByTestId('chess-board')).toHaveAttribute('dir', 'ltr')
  })

  it('toggles coordinates and legal move dots', () => {
    openSettings()
    fireEvent.click(screen.getByRole('switch', { name: 'Coordinates' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Legal move dots' }))
    expect(boardPrefsStore.getState().prefs).toMatchObject({ coordinates: false, legalMoves: false })
  })
})
