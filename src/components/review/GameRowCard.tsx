import { ChessKnight, ChessPawn, ChevronRight, CircleCheck, Frown, Handshake, Trophy } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'
import type { CSSProperties } from 'react'
import { outcomeFor } from '@/games/game-import.service'
import type { ImportedGame, ImportedPlayer, PlayerOutcome } from '@/games/game.types'
import { useI18n } from '@/i18n'
import type { ReviewedGameInfo } from '@/review/review.storage'
import { Avatar } from './Avatar'
import { TIME_CONTROL_STYLE } from './time-control'

const RESULT_COLOR: Record<PlayerOutcome | 'none', string> = {
  win: 'var(--color-success)',
  loss: 'var(--color-danger)',
  draw: 'var(--color-fg-subtle)',
  none: 'var(--color-line)',
}

/** Status badge icons (the same set as the Play result card). */
const RESULT_ICON: Record<PlayerOutcome, LucideIcon> = { win: Trophy, loss: Frown, draw: Handshake }

/** Same thresholds as the review summary's accuracy ring. */
function accuracyColor(value: number): string {
  return value >= 90 ? 'var(--color-success)' : value >= 75 ? 'var(--color-secondary)' : value >= 55 ? 'var(--color-warning)' : 'var(--color-danger)'
}

interface GameRowCardProps {
  game: ImportedGame
  /** The searched username (its games are shown from that player's side). */
  username: string
  reviewed: ReviewedGameInfo | undefined
  onOpen: () => void
}

/**
 * One recent game as a tall, clickable card: time-control tile, both players (colour, avatar,
 * name, rating), time control / date / platform, the result from the searched player's side and,
 * when a review is saved locally, its accuracy.
 */
export function GameRowCard({ game, username, reviewed, onOpen }: GameRowCardProps) {
  const { m } = useI18n()
  const t = m.review.landing
  const descriptionId = useId()
  const resultId = useId()
  const outcome = outcomeFor(game, username)
  const isMine = (player: ImportedPlayer): boolean => player.username.toLowerCase() === username.toLowerCase()
  const myColor = isMine(game.white) ? 'w' : isMine(game.black) ? 'b' : null
  const date = game.playedAt === null ? null : new Date(game.playedAt).toLocaleDateString()
  const style = TIME_CONTROL_STYLE[game.category]
  const TimeIcon = style.icon
  const timeControl = game.timeControl !== null && game.timeControl !== '' ? game.timeControl : null

  const myAccuracy = reviewed === undefined || myColor === null ? null : reviewed.accuracy[myColor]
  const fmt = (value: number | null): string => (value === null ? '—' : value.toFixed(1))
  const reviewedText =
    reviewed === undefined
      ? null
      : myColor !== null
        ? t.reviewedTitle(myAccuracy === null ? null : fmt(myAccuracy))
        : t.reviewedBoth(fmt(reviewed.accuracy.w), fmt(reviewed.accuracy.b))

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={t.reviewGame(game.white.username, game.black.username)}
        aria-describedby={reviewedText === null ? resultId : `${resultId} ${descriptionId}`}
        data-outcome={outcome ?? 'none'}
        data-reviewed={reviewed !== undefined}
        style={{ '--result': RESULT_COLOR[outcome ?? 'none'], '--tc': style.tint } as CSSProperties}
        className="group relative grid min-h-[5.75rem] w-full grid-cols-[minmax(0,1fr)_5.75rem_1rem] items-center gap-x-3 overflow-hidden rounded-2xl border border-line bg-panel py-3.5 ps-4 pe-3 text-start shadow-sm transition duration-200 hover:-translate-y-px hover:border-[color-mix(in_srgb,var(--result)_45%,var(--color-line))] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-secondary/25 sm:grid-cols-[2.75rem_minmax(0,1fr)_6.75rem_1rem] sm:gap-x-4 sm:ps-5 sm:pe-4 @[52rem]:grid-cols-[2.75rem_minmax(0,1.6fr)_minmax(9rem,1fr)_6.75rem_5.5rem_1rem]"
      >
        {/* Result accent on the inline-start edge (absolute: takes no grid cell). */}
        <span className="absolute inset-y-0 start-0 w-1 bg-[var(--result)]" aria-hidden="true" />

        {/* Column 1 (sm+): time-control tile. */}
        <span className="hidden size-11 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--tc)_14%,transparent)] text-[var(--tc)] sm:grid" title={t.categories[game.category]} aria-hidden="true">
          <SmoothIcon icon={TimeIcon} className="size-5" />
        </span>

        {/* Column 2: players (flexible; long names truncate). */}
        <span className="flex min-w-0 flex-col gap-1.5">
          <PlayerLine player={game.white} color="w" mine={myColor === 'w'} />
          <PlayerLine player={game.black} color="b" mine={myColor === 'b'} />
          {/* Cards narrower than 52rem: compact meta line under the players. */}
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-fg-muted @[52rem]:hidden">
            <SmoothIcon icon={TimeIcon} className="size-3.5 shrink-0 text-[var(--tc)] sm:hidden" />
            <span className="shrink-0 font-semibold text-fg">{t.categories[game.category]}</span>
            {timeControl !== null && (
              <span className="shrink-0 tabular-nums">
                · <bdi dir="ltr">{timeControl}</bdi>
              </span>
            )}
            {date !== null && <span className="truncate tabular-nums">· {date}</span>}
          </span>
        </span>

        {/* Column 3 (cards from 52rem): time control, date, platform on one start-aligned guide. */}
        <span className="hidden min-w-0 flex-col items-start gap-1.5 text-xs @[52rem]:flex">
          <span className="flex max-w-full items-center gap-1.5 font-semibold text-fg">
            <span className="truncate">{t.categories[game.category]}</span>
            {timeControl !== null && (
              <bdi dir="ltr" className="shrink-0 font-medium tabular-nums text-fg-muted">
                {timeControl}
              </bdi>
            )}
          </span>
          {date !== null && <span className="tabular-nums text-fg-subtle">{date}</span>}
          <PlatformMark provider={game.provider} />
        </span>

        {/* Result + saved review: stacked on narrower cards, two fixed columns from 52rem (the review cell stays even when empty). */}
        <span className="flex flex-col items-center gap-1.5 @[52rem]:contents">
          <ResultBadge id={resultId} outcome={outcome} result={game.result} />
          {reviewed !== undefined ? (
            <span
              className="inline-flex h-6 w-[4.75rem] items-center justify-center gap-1 justify-self-center rounded-full bg-elevated px-2 text-[11px] font-semibold tabular-nums text-fg-muted"
              title={reviewedText ?? undefined}
              data-testid="reviewed-indicator"
            >
              <SmoothIcon icon={CircleCheck} className="size-3.5 shrink-0 text-success" />
              {myAccuracy !== null ? <span className="badge-text" style={{ '--badge': accuracyColor(myAccuracy) } as CSSProperties}>{fmt(myAccuracy)}%</span> : <span className="truncate">{t.reviewed}</span>}
            </span>
          ) : (
            <span className="hidden @[52rem]:block" aria-hidden="true" />
          )}
          {reviewedText !== null && (
            <span id={descriptionId} className="sr-only">
              {reviewedText}
            </span>
          )}
        </span>

        <SmoothIcon icon={ChevronRight} className="size-4 shrink-0 justify-self-end text-fg-subtle transition duration-200 group-hover:translate-x-0.5 group-hover:text-secondary rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
      </button>
    </li>
  )
}

/**
 * Result from the searched player's side: an icon and a short label (Victory / Defeat / Draw) on a
 * soft tinted surface with a hairline ring. Text colour leans towards the foreground so it keeps
 * its contrast in both themes. Without a searched player in the game, the plain score is shown.
 */
function ResultBadge({ id, outcome, result }: { id: string; outcome: PlayerOutcome | null; result: ImportedGame['result'] }) {
  const { m } = useI18n()
  const base = 'inline-flex h-7 w-[5.5rem] items-center justify-center gap-1 justify-self-center rounded-full px-2 text-xs font-semibold sm:w-[6.25rem] sm:gap-1.5 sm:px-2.5'
  if (outcome === null) {
    return (
      <span id={id} data-testid="result-badge" className={`${base} bg-elevated text-fg-muted tabular-nums`}>
        <bdi dir="ltr">{result}</bdi>
      </span>
    )
  }
  const Icon = RESULT_ICON[outcome]
  return (
    <span
      id={id}
      data-testid="result-badge"
      data-outcome={outcome}
      className={`${base} bg-[linear-gradient(135deg,color-mix(in_srgb,var(--result)_24%,transparent),color-mix(in_srgb,var(--result)_9%,transparent))] text-[color-mix(in_srgb,var(--result)_78%,var(--color-fg))] ring-1 ring-inset ring-[color-mix(in_srgb,var(--result)_38%,transparent)]`}
    >
      <SmoothIcon icon={Icon} className="size-3.5 shrink-0" strokeWidth={2.25} />
      <span className="truncate">{m.review.landing.outcome[outcome]}</span>
    </span>
  )
}

function PlayerLine({ player, color, mine }: { player: ImportedPlayer; color: 'w' | 'b'; mine: boolean }) {
  const { m } = useI18n()
  const t = m.review.landing
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        className={`size-2.5 shrink-0 rounded-[3px] ring-1 ring-inset ${color === 'w' ? 'bg-[#f4f4f2] ring-black/25' : 'bg-[#1c1b19] ring-fg-subtle/70'}`}
        title={color === 'w' ? t.white : t.black}
        aria-hidden="true"
      />
      <Avatar name={player.username} size={24} />
      {/* Name + rating read as one unit: the rating follows the (truncating) name at a fixed 6px gap. */}
      <span className="flex min-w-0 items-center gap-1.5">
        <bdi className={`min-w-0 truncate text-[15px] leading-tight ${mine ? 'font-bold text-fg' : 'font-medium text-fg-muted'}`}>{player.username}</bdi>
        {player.rating !== null && (
          <span
            className={`inline-flex h-5 shrink-0 items-center rounded-md bg-fg/[0.07] px-1.5 text-[13px] font-semibold leading-none tabular-nums ring-1 ring-inset ring-line ${mine ? 'text-fg' : 'text-fg/80'}`}
            data-testid="player-rating"
          >
            {player.rating}
          </span>
        )}
      </span>
    </span>
  )
}

/** Original, generic platform mark (a chess glyph and the platform's name), not the platform's logo. */
export function PlatformMark({ provider }: { provider: ImportedGame['provider'] }) {
  const { m } = useI18n()
  if (provider !== 'chesscom' && provider !== 'lichess') return null
  const Icon = provider === 'chesscom' ? ChessPawn : ChessKnight
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-fg-subtle" data-testid="platform-mark">
      <span className={`grid size-4 place-items-center rounded ${provider === 'chesscom' ? 'bg-secondary/15 text-secondary' : 'bg-fg/10 text-fg'}`} aria-hidden="true">
        <SmoothIcon icon={Icon} className="size-3" />
      </span>
      {provider === 'chesscom' ? m.review.landing.chesscom : m.review.landing.lichess}
    </span>
  )
}
