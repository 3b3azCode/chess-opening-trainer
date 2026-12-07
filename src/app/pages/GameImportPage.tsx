import { ChevronRight, FileUp, Loader2, Search, ClipboardPaste, FlaskConical, Layers } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { ChessBoard } from '@/components/board/ChessBoard'
import { Avatar } from '@/components/review/Avatar'
import { ReviewWorkspace } from '@/components/review/ReviewWorkspace'
import { filterGames, gameFromPgn, latestGame, outcomeFor } from '@/games/game-import.service'
import type { GameCategory, ImportedGame, PlayerOutcome } from '@/games/game.types'
import { SAMPLE_GAME_PGN } from '@/games/sample-game'
import { useI18n } from '@/i18n'
import { restoreCurrentGame, reviewStore, useReviewStore } from '@/review/review.store'
import { createBranchingService, createChessStore } from '@/stores/chess.store'

const SOURCE_CARD =
  'flex items-center gap-3 rounded-lg border border-line bg-panel px-4 py-3.5 text-sm font-semibold shadow-sm transition duration-200 hover:border-accent/40 hover:bg-elevated hover:shadow-sm'

const MAX_FILE_BYTES = 1_000_000
const RESULT_TEXT: Record<PlayerOutcome, string> = {
  win: 'text-success',
  loss: 'text-danger',
  draw: 'text-fg-muted',
}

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

function Landing() {
  const { m } = useI18n()
  const t = m.review.landing
  const { provider, username, games, gamesStatus, gamesError, skipped, searched, filter } = useReviewStore(
    useShallow((s) => ({ provider: s.provider, username: s.username, games: s.games, gamesStatus: s.gamesStatus, gamesError: s.gamesError, skipped: s.skipped, searched: s.searched, filter: s.filter })),
  )
  const actions = reviewStore.getState()
  const [pgnOpen, setPgnOpen] = useState(false)
  const [pgn, setPgn] = useState('')
  const [pgnError, setPgnError] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const preview = useMemo(() => {
    const store = createChessStore(createBranchingService())
    store.getState().loadPgn(SAMPLE_GAME_PGN)
    store.getState().goToLive()
    return store
  }, [])

  const name = searched?.username ?? ''
  const visible = useMemo(() => (searched === null ? [] : filterGames(games, name, filter)), [games, name, filter, searched])
  const latest = useMemo(() => latestGame(games), [games])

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
  const categories = [...new Set(games.map((g) => g.category))] as GameCategory[]

  return (
    <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-8 p-4 lg:p-10" data-testid="game-import">
      <div className="stagger flex flex-col gap-8 lg:flex-row lg:items-start">
      <section className="flex min-w-0 flex-1 flex-col gap-6">
        <header>
          <img src="/icons/nav/analysis.svg" alt="" className="mb-4 size-14" />
          <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-fg-muted">{t.subtitle}</p>
        </header>

        <form
          className="flex flex-col gap-4 rounded-xl border border-line bg-panel/80 p-5 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault()
            void actions.loadGames()
          }}
        >
          <div role="radiogroup" aria-label={t.platform} className="inline-flex w-fit rounded-md bg-app p-1 ring-1 ring-inset ring-line">
            {(['chesscom', 'lichess'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={provider === value}
                onClick={() => actions.setProvider(value)}
                className={`rounded-sm px-4 py-1.5 text-sm font-semibold transition-colors ${provider === value ? 'bg-elevated text-fg shadow-sm' : 'text-fg-subtle hover:text-fg'}`}
              >
                {value === 'chesscom' ? t.chesscom : t.lichess}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-xs font-semibold text-fg-muted">
              {t.username(platformLabel)}
              <input value={username} onChange={(event) => actions.setUsername(event.target.value)} placeholder={t.usernamePlaceholder} autoComplete="off" spellCheck={false} dir="ltr" className="h-11 rounded-md border border-line bg-app px-3 text-sm text-fg transition placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/25" />
            </label>
            {gamesStatus === 'loading' ? (
              <button type="button" onClick={() => actions.cancelLoadGames()} className="flex h-11 items-center gap-2 rounded-md bg-elevated px-5 text-sm font-semibold hover:bg-line">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {t.cancelLoading}
              </button>
            ) : (
              <button type="submit" disabled={username.trim() === ''} className="flex h-11 items-center gap-2 rounded-md bg-accent px-6 text-sm font-bold text-on-accent shadow-sm transition hover:bg-accent-hover disabled:translate-y-0 disabled:opacity-50">
                <Search className="size-4" aria-hidden="true" />
                {t.getGames}
              </button>
            )}
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-3">
          <button type="button" onClick={() => setPgnOpen(true)} className={SOURCE_CARD}>
            <ClipboardPaste className="size-5 text-accent" aria-hidden="true" />
            {t.pastePgn}
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className={SOURCE_CARD}>
            <FileUp className="size-5 text-accent" aria-hidden="true" />
            {t.importFile}
          </button>
          <input ref={fileRef} type="file" accept=".pgn,text/plain" className="sr-only" tabIndex={-1} aria-label={t.importFile} onChange={(event) => { void onFile(event.target.files?.[0]); event.target.value = '' }} />
          <button type="button" onClick={() => review(gameFromPgn(SAMPLE_GAME_PGN, 'sample', 'opera-game'))} className={SOURCE_CARD}>
            <FlaskConical className="size-5 text-accent" aria-hidden="true" />
            {t.trySample}
          </button>
        </div>
        <Link to="/analysis/free" className="flex w-fit items-center gap-2 rounded-md py-1 text-sm font-semibold text-accent hover:text-accent-hover">
          <Layers className="size-4" aria-hidden="true" />
          {t.freeAnalysis}
        </Link>

        {fileError !== null && <p role="alert" className="text-sm text-danger">{fileError}</p>}

        {gamesStatus === 'error' && gamesError !== null && (
          <div role="alert" className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm" data-testid="games-error">
            <p>{gamesError.code === 'rate-limited' ? t.rateLimited(gamesError.retryAfterSeconds) : gamesError.message}</p>
            <p className="mt-1 text-xs text-fg-muted">{t.errorHint}</p>
            <button type="button" onClick={() => void actions.loadGames()} className="mt-2 rounded-md bg-elevated px-3 py-1 text-xs font-semibold hover:bg-line">
              {t.errorRetry}
            </button>
          </div>
        )}

      </section>

      <aside className="mx-auto hidden w-full max-w-sm shrink-0 lg:sticky lg:top-10 lg:block lg:w-80 xl:w-96" aria-hidden="true">
        <div className="pointer-events-none overflow-hidden rounded-xl border border-line p-2 shadow-lg ring-8 ring-accent/5 bg-panel" style={{ aspectRatio: '1 / 1' }}>
          <ChessBoard store={preview} interactive={false} id="landing-preview" />
        </div>
        <p className="mt-2 text-center text-xs text-fg-subtle">{t.previewCaption}</p>
      </aside>
      </div>

      {/* Full content width: the list gets real columns on wide screens instead of sharing a row with the preview. */}
        {gamesStatus === 'ready' && searched !== null && (
        <section aria-label={t.gamesList} className="flex flex-col gap-2">
          <h2 className="text-base font-bold">{t.recent(games.length, searched.username)}</h2>
          {skipped > 0 && <p className="text-xs text-fg-subtle">{t.skipped(skipped)}</p>}
          {games.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label={t.filterGroup} className="flex gap-1">
                {(['all', 'win', 'loss', 'draw'] as const).map((value) => (
                  <button key={value} type="button" aria-pressed={filter.outcome === value} onClick={() => actions.setFilter({ outcome: value })} className={`rounded-full px-3 py-1 text-xs font-semibold ${filter.outcome === value ? 'bg-accent text-on-accent' : 'bg-elevated text-fg-muted hover:bg-line'}`}>
                    {t.filters[value]}
                  </button>
                ))}
              </div>
              <label className="sr-only" htmlFor="category-filter">{t.categoryFilter}</label>
              <select id="category-filter" value={filter.category} onChange={(event) => actions.setFilter({ category: event.target.value as GameCategory | 'all' })} className="h-7 rounded-md border border-line bg-elevated px-2 text-xs">
                <option value="all">{t.allCategories}</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{t.categories[category]}</option>
                ))}
              </select>
            </div>
          )}
          {games.length === 0 ? <p className="text-sm text-fg-muted">{t.none}</p> : visible.length === 0 ? <p className="text-sm text-fg-muted">{t.noMatch}</p> : (
            <ul className="stagger divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel shadow-sm" data-testid="game-list">
              {visible.map((item) => {
                const outcome = outcomeFor(item, name)
                const mine = (player: ImportedGame['white']): boolean => player.username.toLowerCase() === name.toLowerCase()
                const opponent = mine(item.white) ? item.black : item.white
                const date = item.playedAt === null ? null : new Date(item.playedAt).toLocaleDateString()
                const meta = [item.timeControl, t.categories[item.category], date].filter(Boolean).join(' · ')
                return (
                  <li key={`${item.provider}:${item.id}`}>
                    <button
                      type="button"
                      aria-label={t.reviewGame(item.white.username, item.black.username)}
                      onClick={() => review(item)}
                      data-outcome={outcome ?? 'none'}
                      className="group flex w-full items-center gap-4 px-4 py-3 text-start transition-colors hover:bg-elevated"
                    >
                      <span className={`w-14 shrink-0 text-xs font-bold uppercase tracking-wide ${outcome === null ? 'text-fg-subtle' : RESULT_TEXT[outcome]}`}>
                        {outcome === null ? item.result : t.outcome[outcome]}
                      </span>
                      <Avatar name={opponent.username} size={30} />
                      <span className="min-w-0 flex-1" dir="ltr">
                        <span className="block truncate text-sm font-semibold">
                          <span className={mine(item.white) ? 'font-bold text-fg' : 'text-fg-muted'}>{item.white.username} </span>
                          {item.white.rating !== null && <span className="text-fg-subtle">({item.white.rating}) </span>}
                          <span className="text-fg-subtle">vs </span>
                          <span className={mine(item.black) ? 'font-bold text-fg' : 'text-fg-muted'}>{item.black.username}</span>
                          {item.black.rating !== null && <span className="text-fg-subtle"> ({item.black.rating})</span>}
                        </span>
                        <span className="block truncate text-xs text-fg-muted lg:hidden">{[outcome === null ? null : item.termination, meta].filter(Boolean).join(' · ')}</span>
                      </span>
                      {/* Wide screens: the details get their own columns. */}
                      <span className="hidden w-56 shrink-0 truncate text-xs text-fg-muted lg:block">{outcome === null ? '' : item.termination}</span>
                      <span className="hidden w-36 shrink-0 truncate text-xs text-fg-muted lg:block">
                        <span className="font-semibold text-fg">{t.categories[item.category]}</span>
                        {item.timeControl !== null && item.timeControl !== '' && <span dir="ltr"> · {item.timeControl}</span>}
                      </span>
                      <span className="hidden w-24 shrink-0 text-xs tabular-nums text-fg-subtle lg:block">{date ?? ''}</span>
                      {latest !== null && latest.id === item.id && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent">{t.latest}</span>}
                      <span className="flex items-center text-xs font-semibold text-fg-subtle transition-colors group-hover:text-accent">
                        {t.review}
                        <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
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
