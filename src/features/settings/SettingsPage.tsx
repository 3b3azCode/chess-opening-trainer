/** /settings (Phase 8): board, arrows, engine, appearance, sound and data. Every control applies and saves at once. */
import { useI18n, useLocaleStore } from '@/i18n'
import { useAnnotationStyleStore } from '@/stores/annotation-style.store'
import { useAuthStore } from '@/stores/auth.store'
import { backdropStore, useBackdropStore } from '@/stores/backdrop.store'
import { boardPrefsStore, useBoardPrefs } from '@/stores/board-prefs.store'
import { useSoundStore } from '@/stores/sound.store'
import { themeStore, useThemeStore } from '@/stores/theme.store'
import { ANNOTATION_COLORS, BOARD_THEMES, PIECE_THEMES, pieceAssetUrl } from '@/themes'
import type { BoardTheme, PieceTheme } from '@/themes'
import { BoardLookPreview } from './BoardLookPreview'
import { DataSection } from './DataSection'
import { EngineSection } from './EngineSection'
import { ChoiceCards, SettingsSection, SliderRow, SwitchRow } from './controls'

const SAMPLE_PIECES = ['wK', 'wN', 'bQ', 'bP'] as const

function BoardSwatch({ theme }: { theme: BoardTheme }) {
  return (
    <svg viewBox="0 0 4 2" className="h-7 w-14 rounded-md" aria-hidden="true" shapeRendering="crispEdges">
      <rect width="4" height="2" fill={theme.light} />
      <path d="M1 0h1v1H1zM3 0h1v1H3zM0 1h1v1H0zM2 1h1v1H2z" fill={theme.dark} />
    </svg>
  )
}

function PieceSample({ theme, background }: { theme: PieceTheme; background: string }) {
  return (
    <span className="flex rounded-md px-1" style={{ background }} dir="ltr" aria-hidden="true">
      {SAMPLE_PIECES.map((code) => (
        <img key={code} src={pieceAssetUrl(theme, code)} alt="" className="size-9" />
      ))}
    </span>
  )
}

function BoardSection() {
  const { m } = useI18n()
  const t = m.settings.board
  const prefs = useBoardPrefs((value) => value)
  const { setPrefs } = boardPrefsStore.getState()
  return (
    <SettingsSection title={t.title}>
      <ChoiceCards
        legend={t.colors}
        value={prefs.boardTheme}
        choices={Object.values(BOARD_THEMES).map((theme) => ({ value: theme.id, label: t.themes[theme.id], art: <BoardSwatch theme={theme} /> }))}
        onChange={(boardTheme) => setPrefs({ boardTheme })}
      />
      <ChoiceCards
        legend={t.pieces}
        value={prefs.pieceTheme}
        choices={Object.values(PIECE_THEMES).map((theme) => ({
          value: theme.id,
          label: t.pieceSets[theme.id],
          art: <PieceSample theme={theme} background={BOARD_THEMES[prefs.boardTheme].dark} />,
        }))}
        onChange={(pieceTheme) => setPrefs({ pieceTheme })}
      />
      <SwitchRow label={t.coordinates} hint={t.coordinatesHint} checked={prefs.coordinates} onChange={(coordinates) => setPrefs({ coordinates })} />
      <SwitchRow label={t.legalMoves} hint={t.legalMovesHint} checked={prefs.legalMoves} onChange={(legalMoves) => setPrefs({ legalMoves })} />
    </SettingsSection>
  )
}

function ArrowsSection() {
  const { m } = useI18n()
  const t = m.settings.arrows
  const { style, setStyle, resetStyle } = useAnnotationStyleStore()
  return (
    <SettingsSection title={t.title} hint={t.hint}>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {ANNOTATION_COLORS.map((color) => (
          <label key={color} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="color"
              aria-label={t.colors[color].name}
              value={style.colors[color]}
              onChange={(event) => setStyle({ colors: { [color]: event.target.value } })}
              className="settings-color"
            />
            <span>
              <span className="block text-sm font-semibold">{t.colors[color].name}</span>
              <span className="block text-sm text-fg-muted">{t.colors[color].use}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <SliderRow label={t.opacity} value={style.opacity} min={0.2} max={1} step={0.02} onChange={(opacity) => setStyle({ opacity })} />
        <SliderRow label={t.arrowWidth} value={style.arrowWidth} min={0.06} max={0.3} step={0.01} onChange={(arrowWidth) => setStyle({ arrowWidth })} />
        <SliderRow label={t.circleWidth} value={style.circleWidth} min={0.03} max={0.15} step={0.01} onChange={(circleWidth) => setStyle({ circleWidth })} />
      </div>
      <button type="button" onClick={resetStyle} className="min-h-11 self-start rounded-lg border border-line px-4 text-sm font-semibold transition-colors hover:bg-elevated">
        {t.reset}
      </button>
    </SettingsSection>
  )
}

function AppearanceSection() {
  const { m, locale } = useI18n()
  const t = m.settings.appearance
  const theme = useThemeStore((state) => state.theme)
  const backdrop = useBackdropStore((state) => state.enabled)
  return (
    <SettingsSection title={t.title}>
      <ChoiceCards
        legend={t.theme}
        value={theme}
        choices={[{ value: 'dark', label: t.dark }, { value: 'light', label: t.light }]}
        onChange={(value) => themeStore.getState().setTheme(value)}
      />
      <ChoiceCards
        legend={t.language}
        value={locale}
        choices={[{ value: 'en', label: 'English', lang: 'en' }, { value: 'ar', label: 'العربية', lang: 'ar' }]}
        onChange={(value) => useLocaleStore.getState().setLocale(value)}
      />
      <SwitchRow label={t.backdrop} hint={t.backdropHint} checked={backdrop} onChange={() => backdropStore.getState().toggle()} />
    </SettingsSection>
  )
}

function SoundSection() {
  const { m } = useI18n()
  const t = m.settings.sound
  const enabled = useSoundStore((state) => state.enabled)
  return (
    <SettingsSection title={t.title}>
      <SwitchRow label={t.pieces} hint={t.piecesHint} checked={enabled} onChange={() => useSoundStore.getState().toggleSound()} />
    </SettingsSection>
  )
}

export function SettingsPage() {
  const { m, locale } = useI18n()
  const t = m.settings
  const signedIn = useAuthStore((state) => state.status === 'signed-in')
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
      <header className="flex items-center gap-4">
        <img src="/icons/nav/settings.svg" alt="" className="size-12 shrink-0" />
        <div>
          <h1 className="text-3xl font-extrabold">{t.title}</h1>
          <p className="mt-1 text-base text-fg-muted">
            {t.subtitle} {signedIn ? t.savedAccount : t.savedDevice}
          </p>
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="order-2 flex min-w-0 flex-col gap-6 lg:order-1">
          <BoardSection />
          <ArrowsSection />
          <EngineSection />
          <AppearanceSection />
          <SoundSection />
          {/* Keyed by language: its result messages are finished sentences. */}
          <DataSection key={locale} />
        </div>
        <div className="order-1 min-w-0 lg:sticky lg:top-8 lg:order-2">
          <BoardLookPreview />
        </div>
      </div>
    </div>
  )
}
