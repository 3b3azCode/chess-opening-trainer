import { ChessKnight, ChessPawn, ChevronRight, CircleCheck } from 'lucide-react'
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

/** Same thresholds as the review summary's accuracy ring. */
function accuracyColor(value: number): string {
  return value >= 90 ? 'var(--color-success)' : value >= 75 ? 'var(--color-accent)' : value >= 55 ? 'var(--color-warning)' : 'var(--color-danger)'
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
        aria-describedby={reviewedText === null ? undefined : descriptionId}
        data-outcome={outcome ?? 'none'}
        data-reviewed={reviewed !== undefined}
        style={{ '--result': RESULT_COLOR[outcome ?? 'none'], '--tc': style.tint } as CSSProperties}
        className="group relative flex min-h-[5.75rem] w-full items-center gap-3 overflow-hidden rounded-2xl border border-line bg-panel py-3.5 ps-4 pe-3 text-start shadow-sm transition duration-200 hover:-translate-y-px hover:border-[color-mix(in_srgb,var(--result)_45%,var(--color-line))] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/25 sm:gap-4 sm:ps-5 sm:pe-4"
      >
        {/* Result accent on the inline-start edge. */}
        <span className="absolute inset-y-0 start-0 w-1 bg-[var(--result)]" aria-hidden="true" />

        <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--tc)_14%,transparent)] text-[var(--tc)] sm:grid" title={t.categories[game.category]} aria-hidden="true">
          <TimeIcon className="size-5" />
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <PlayerLine player={game.white} color="w" mine={myColor === 'w'} />
          <PlayerLine player={game.black} color="b" mine={myColor === 'b'} />
          {/* Phones: compact meta line under the players. */}
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-fg-muted md:hidden">
            <TimeIcon className="size-3.5 shrink-0 text-[var(--tc)] sm:hidden" aria-hidden="true" />
            <span className="shrink-0 font-semibold text-fg">{t.categories[game.category]}</span>
            {timeControl !== null && (
              <span className="shrink-0 tabular-nums">
                · <bdi dir="ltr">{timeControl}</bdi>
              </span>
            )}
            {date !== null && <span className="truncate tabular-nums">· {date}</span>}
          </span>
        </span>

        <span className="hidden w-36 shrink-0 flex-col items-end gap-1.5 text-xs md:flex">
          <span className="flex items-center gap-1.5 font-semibold text-fg">
            {t.categories[game.category]}
            {timeControl !== null && (
              <bdi dir="ltr" className="font-medium tabular-nums text-fg-muted">
                {timeControl}
              </bdi>
            )}
          </span>
          {date !== null && <span className="tabular-nums text-fg-subtle">{date}</span>}
          <PlatformMark provider={game.provider} />
        </span>

        <span className="flex w-[4.75rem] shrink-0 flex-col items-end gap-1.5 sm:w-24">
          <span
            className="inline-flex h-7 min-w-16 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--result)_16%,transparent)] px-2.5 text-[11px] font-bold uppercase tracking-wide"
            style={{ color: outcome === null ? 'var(--color-fg-muted)' : outcome === 'draw' ? 'var(--color-fg-muted)' : 'var(--result)' }}
          >
            {outcome === null ? <bdi dir="ltr">{game.result}</bdi> : t.outcome[outcome]}
          </span>
          {reviewed !== undefined && (
            <span
              className="inline-flex h-6 items-center gap-1 rounded-full bg-elevated px-2 text-[11px] font-semibold tabular-nums text-fg-muted"
              title={reviewedText ?? undefined}
              data-testid="reviewed-indicator"
            >
              <CircleCheck className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
              {myAccuracy !== null ? <span style={{ color: accuracyColor(myAccuracy) }}>{fmt(myAccuracy)}%</span> : <span className="truncate">{t.reviewed}</span>}
            </span>
          )}
          {reviewedText !== null && (
            <span id={descriptionId} className="sr-only">
              {reviewedText}
            </span>
          )}
        </span>

        <ChevronRight className="size-4 shrink-0 text-fg-subtle transition duration-200 group-hover:translate-x-0.5 group-hover:text-accent rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
      </button>
    </li>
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
      <bdi className={`min-w-0 truncate text-[15px] leading-tight ${mine ? 'font-bold text-fg' : 'font-medium text-fg-muted'}`}>{player.username}</bdi>
      {player.rating !== null && (
        <span className="shrink-0 rounded-md bg-elevated px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-fg-muted">{player.rating}</span>
      )}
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
      <span className={`grid size-4 place-items-center rounded ${provider === 'chesscom' ? 'bg-accent/15 text-accent' : 'bg-fg/10 text-fg'}`} aria-hidden="true">
        <Icon className="size-3" />
      </span>
      {provider === 'chesscom' ? m.review.landing.chesscom : m.review.landing.lichess}
    </span>
  )
}
