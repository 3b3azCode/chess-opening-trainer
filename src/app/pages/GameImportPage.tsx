import { ChevronRight, ClipboardPaste, FileUp, FlaskConical, Layers, Loader2, Search } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { ChessBoard } from '@/components/board/ChessBoard'
import { GameRowCard, PlatformMark } from '@/components/review/GameRowCard'
import { ReviewWorkspace } from '@/components/review/ReviewWorkspace'
import { CATEGORY_ORDER, TIME_CONTROL_STYLE } from '@/components/review/time-control'
import { Dropdown } from '@/components/ui/Dropdown'
import type { DropdownOption } from '@/components/ui/Dropdown'
import { filterGames, gameFromPgn } from '@/games/game-import.service'
import type { GameCategory, ImportedGame } from '@/games/game.types'
import { SAMPLE_GAME_PGN } from '@/games/sample-game'
import { useI18n } from '@/i18n'
import { gameKeyOf, restoreCurrentGame, reviewStore, useReviewStore } from '@/review/review.store'
import { createBranchingService, createChessStore } from '@/stores/chess.store'

const FIELD_LABEL = 'text-xs font-semibold uppercase tracking-wider text-fg-subtle'

const MAX_FILE_BYTES = 1_000_000

/** /analysis: game import landing page. An open review replaces it (same route, same board). */
export function GameImportPage() {
  const game = useReviewStore((s) => s.game)
  const chess = useReviewStore((s) => s.chess)
  // Reopen the review that was open before a page refresh (cached results make it instant).
  useEffect(() => {
    if (reviewStore.getState().game !== null) return
    const saved = restoreCurrentGame()
    if (saved !== null) void reviewStore.getState().openGame(saved.game)
  }, [])
  if (game !== null && chess !== null) return <ReviewWorkspace chess={chess} />
  return <Landing />
}

const SAVED_PREVIEW = 5

function Landing() {
  const { m } = useI18n()
  const t = m.review.landing
  const { provider, username, games, gamesStatus, gamesError, skipped, searched, filter, reviewed, saved } = useReviewStore(
    useShallow((s) => ({ provider: s.provider, username: s.username, games: s.games, gamesStatus: s.gamesStatus, gamesError: s.gamesError, skipped: s.skipped, searched: s.searched, filter: s.filter, reviewed: s.reviewed, saved: s.saved })),
  )
  const [showAllSaved, setShowAllSaved] = useState(false)
  const actions = reviewStore.getState()
  const [pgnOpen, setPgnOpen] = useState(false)
  const [pgn, setPgn] = useState('')
  const [pgnError, setPgnError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Saved-review indicators: refreshed whenever the landing is shown (e.g. after closing a review).
  useEffect(() => {
    void reviewStore.getState().refreshSaved()
  }, [])

  const preview = useMemo(() => {
    const store = createChessStore(createBranchingService())
    store.getState().loadPgn(SAMPLE_GAME_PGN)
    store.getState().goToLive()
    return store
  }, [])

  const name = searched?.username ?? ''
  const visible = useMemo(() => (searched === null ? [] : filterGames(games, name, filter)), [games, name, filter, searched])

  const review = (item: ImportedGame): void => void actions.openGame(item, name)
  const submitPgn = (): void => {
    try {
      void actions.openGame(gameFromPgn(pgn))
    } catch (error) {
      setPgnError(t.pgnInvalid(error instanceof Error ? error.message : String(error)))
    }
  }
  const onFile = async (file: File | undefined): Promise<void> => {
    if (file === undefined) return
    setFileError(null)
    if (file.size > MAX_FILE_BYTES) return setFileError(t.fileTooLarge)
    try {
      const text = await file.text()
      void actions.openGame(gameFromPgn(text))
    } catch (error) {
      setFileError(error instanceof Error && !(error instanceof DOMException) ? t.pgnInvalid(error.message) : t.fileInvalid)
    }
  }
  const platformLabel = provider === 'chesscom' ? t.chesscom : t.lichess
  const present = new Set(games.map((g) => g.category))
  const categoryOptions: DropdownOption<GameCategory | 'all'>[] = (['all', ...CATEGORY_ORDER.filter((category) => present.has(category))] as const).map((value) => ({
    value,
    label: value === 'all' ? t.allCategories : t.categories[value],
    icon: TIME_CONTROL_STYLE[value].icon,
    tint: TIME_CONTROL_STYLE[value].tint,
  }))

  return (
    // One centered container (68rem) shared by the hero and the games list: both use the same edges.
    <div className="mx-auto flex min-h-full w-full max-w-[68rem] flex-col gap-10 px-4 py-6 sm:px-6 lg:gap-12 lg:px-8 lg:py-10" data-testid="game-import">
      {/* Hero: 65 / 35 grid (form column / board preview), stacked below lg. */}
      <div className="stagger grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] lg:items-center lg:gap-10">
        <section className="flex min-w-0 flex-col gap-6">
          <header className="flex items-start gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[color-mix(in_srgb,#60a5fa_14%,transparent)]" aria-hidden="true">
              <img src="/icons/nav/analysis.svg" alt="" className="size-9" />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{t.title}</h1>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-fg-muted">{t.subtitle}</p>
            </div>
          </header>

          <form
            className="flex flex-col gap-5 rounded-2xl border border-line bg-panel p-5 shadow-sm sm:p-6"
            onSubmit={(event) => {
              event.preventDefault()
              void actions.loadGames()
            }}
          >
            <div className="flex flex-col gap-2">
              <span className={FIELD_LABEL}>{t.platform}</span>
              <Segmented
                role="radiogroup"
                label={t.platform}
                value={provider}
                options={[
                  { value: 'chesscom', label: t.chesscom },
                  { value: 'lichess', label: t.lichess },
                ]}
                onChange={(value) => actions.setProvider(value)}
              />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex min-w-52 flex-1 flex-col gap-2">
                <span className={FIELD_LABEL}>{t.username(platformLabel)}</span>
                <span className="relative">
                  <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
                  <input
                    value={username}
                    onChange={(event) => actions.setUsername(event.target.value)}
                    placeholder={t.usernamePlaceholder}
                    autoComplete="off"
                    spellCheck={false}
                    dir="ltr"
                    className="h-11 w-full rounded-xl border border-line bg-app/60 ps-10 pe-3 text-sm text-fg transition placeholder:text-fg-subtle hover:border-fg-subtle/40 focus:border-accent/60 focus:outline-none focus:ring-4 focus:ring-accent/15 rtl:text-right"
                  />
                </span>
              </label>
              {gamesStatus === 'loading' ? (
                <button type="button" onClick={() => actions.cancelLoadGames()} className="flex h-11 items-center gap-2 rounded-xl border border-line bg-elevated px-5 text-sm font-semibold transition-colors hover:bg-line">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t.cancelLoading}
                </button>
              ) : (
                <button type="submit" disabled={username.trim() === ''} className="flex h-11 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-bold text-on-accent shadow-sm transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50">
                  {t.getGames}
                  <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-3">
            <SourceButton icon={ClipboardPaste} tint="#60a5fa" label={t.pastePgn} onClick={() => setPgnOpen(true)} />
            <SourceButton icon={FileUp} tint="#a78bfa" label={t.importFile} onClick={() => fileRef.current?.click()} />
            <input ref={fileRef} type="file" accept=".pgn,text/plain" className="sr-only" tabIndex={-1} aria-label={t.importFile} onChange={(event) => { void onFile(event.target.files?.[0]); event.target.value = '' }} />
            <SourceButton icon={FlaskConical} tint="#f59e0b" label={t.trySample} onClick={() => review(gameFromPgn(SAMPLE_GAME_PGN, 'sample', 'opera-game'))} />
          </div>
          <Link to="/analysis/free" className="flex w-fit items-center gap-2 rounded-lg py-1 text-sm font-semibold text-accent transition-colors hover:text-accent-hover">
            <Layers className="size-4" aria-hidden="true" />
            {t.freeAnalysis}
            <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          </Link>

          {fileError !== null && <p role="alert" className="text-sm text-danger">{fileError}</p>}

          {gamesStatus === 'error' && gamesError !== null && (
            <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm" data-testid="games-error">
              <p>{gamesError.code === 'rate-limited' ? t.rateLimited(gamesError.retryAfterSeconds) : gamesError.message}</p>
              <p className="mt-1 text-xs text-fg-muted">{t.errorHint}</p>
              <button type="button" onClick={() => void actions.loadGames()} className="mt-3 rounded-lg bg-elevated px-3 py-1.5 text-xs font-semibold hover:bg-line">
                {t.errorRetry}
              </button>
            </div>
          )}
        </section>

        <aside className="hidden w-full min-w-0 lg:block" aria-hidden="true">
          <div className="pointer-events-none overflow-hidden rounded-2xl border border-line bg-panel p-2 shadow-lg ring-8 ring-accent/5" style={{ aspectRatio: '1 / 1' }}>
            <ChessBoard store={preview} interactive={false} id="landing-preview" />
          </div>
          <p className="mt-2.5 text-center text-xs text-fg-subtle">{t.previewCaption}</p>
        </aside>
      </div>

      {/* Recent games: same container edges as the hero; tall row cards, newest first. The list is a
          size container: cards switch to their full column layout from their own width (52rem). */}
      {gamesStatus === 'ready' && searched !== null && (
        <section aria-label={t.gamesList} className="flex w-full flex-col gap-4 border-t border-line pt-8 lg:pt-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <PlatformMark provider={searched.provider} />
              </div>
              <h2 className="mt-1.5 text-xl font-bold tracking-tight">{t.recent(games.length, searched.username)}</h2>
              {skipped > 0 && <p className="mt-1 text-xs text-fg-subtle">{t.skipped(skipped)}</p>}
            </div>
            {games.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                <Segmented
                  role="group"
                  label={t.filterGroup}
                  value={filter.outcome}
                  options={(['all', 'win', 'loss', 'draw'] as const).map((value) => ({ value, label: t.filters[value] }))}
                  onChange={(value) => actions.setFilter({ outcome: value })}
                  size="sm"
                />
                <Dropdown
                  id="category-filter"
                  label={t.categoryFilter}
                  value={filter.category}
                  options={categoryOptions}
                  onChange={(value) => actions.setFilter({ category: value })}
                  className="min-w-44"
                />
              </div>
            )}
          </div>
          {games.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-fg-muted">{t.none}</p>
          ) : visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-fg-muted">{t.noMatch}</p>
          ) : (
            <ul className="stagger @container flex flex-col gap-2.5" data-testid="game-list">
              {visible.map((item) => (
                <GameRowCard key={`${item.provider}:${item.id}`} game={item} username={name} reviewed={reviewed.get(gameKeyOf(item))} onOpen={() => review(item)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Reviewed games (saved with their review; synced with the account when signed in). */}
      {saved.length > 0 && (
        <section aria-label={t.savedTitle} className="flex w-full flex-col gap-4 border-t border-line pt-8 lg:pt-10" data-testid="saved-games">
          <div>
            <h2 className="text-xl font-bold tracking-tight">{t.savedTitle}</h2>
            <p className="mt-1 text-xs text-fg-subtle">{t.savedHint}</p>
          </div>
          <ul className="@container flex flex-col gap-2.5">
            {(showAllSaved ? saved : saved.slice(0, SAVED_PREVIEW)).map((item) => (
              <GameRowCard key={item.gameKey} game={item.game} username={item.username} reviewed={reviewed.get(item.gameKey)} onOpen={() => void actions.openGame(item.game, item.username)} />
            ))}
          </ul>
          {!showAllSaved && saved.length > SAVED_PREVIEW && (
            <button type="button" onClick={() => setShowAllSaved(true)} className="self-start rounded-md bg-elevated px-3 py-1.5 text-sm font-semibold hover:bg-line">
              {t.savedMore(saved.length)}
            </button>
          )}
        </section>
      )}

      {pgnOpen && (
        <div role="dialog" aria-modal="true" aria-label={t.pgnTitle} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 shadow-lg">
            <h2 className="mb-2 text-base font-bold">{t.pgnTitle}</h2>
            <textarea value={pgn} onChange={(event) => { setPgn(event.target.value); setPgnError(null) }} placeholder={t.pgnPlaceholder} rows={10} dir="ltr" className="w-full rounded-md border border-line bg-elevated p-2 font-mono text-xs" />
            {pgnError !== null && <p role="alert" className="mt-1 text-sm text-danger">{pgnError}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => { setPgnOpen(false); setPgnError(null) }} className="rounded-md bg-elevated px-3 py-1.5 text-sm font-semibold hover:bg-line">{t.pgnCancel}</button>
              <button type="button" disabled={pgn.trim() === ''} onClick={submitPgn} className="rounded-md bg-accent px-3 py-1.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-50">{t.pgnReview}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Segmented control: a radio group (platform) or a group of toggle buttons (result filter). */
function Segmented<T extends string>({
  role,
  label,
  value,
  options,
  onChange,
  size = 'md',
}: {
  role: 'radiogroup' | 'group'
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div role={role} aria-label={label} className="inline-flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-app/70 p-1 ring-1 ring-inset ring-line">
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            {...(role === 'radiogroup' ? { role: 'radio', 'aria-checked': active } : { 'aria-pressed': active })}
            onClick={() => onChange(option.value)}
            className={`shrink-0 rounded-lg font-semibold transition-all duration-200 ${size === 'sm' ? 'h-7 px-3 text-xs' : 'h-9 px-5 text-sm'} ${
              active ? 'bg-panel text-fg shadow-sm ring-1 ring-line' : 'text-fg-subtle hover:text-fg'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function SourceButton({ icon: Icon, tint, label, onClick }: { icon: LucideIcon; tint: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ '--tint': tint } as CSSProperties}
      className="lift flex items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3 text-start text-sm font-semibold shadow-sm hover:border-[color-mix(in_srgb,var(--tint)_45%,var(--color-line))]"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--tint)_15%,transparent)] text-[var(--tint)]">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0">{label}</span>
    </button>
  )
}
