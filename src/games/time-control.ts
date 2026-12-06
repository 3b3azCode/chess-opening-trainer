import type { GameCategory } from './game.types'

function minutes(seconds: number): string {
  if (seconds >= 60 && seconds % 60 === 0) return String(seconds / 60)
  if (seconds === 30) return '½'
  if (seconds === 15) return '¼'
  return seconds < 60 ? `${seconds}s` : (seconds / 60).toFixed(1).replace(/\.0$/, '')
}

/** Chess.com time_control: "300", "180+2" or "1/86400" (daily). */
export function formatChessComTimeControl(value: string | undefined): string | null {
  if (value === undefined || value === '') return null
  const daily = /^1\/(\d+)$/.exec(value)
  if (daily !== null) {
    const days = Number(daily[1]) / 86400
    return `${days} day${days === 1 ? '' : 's'}/move`
  }
  const match = /^(\d+)(?:\+(\d+))?$/.exec(value)
  if (match === null) return null
  return `${minutes(Number(match[1]))}+${Number(match[2] ?? 0)}`
}

/** Lichess clock: initial seconds + increment seconds. */
export function formatClock(initial: number, increment: number): string {
  return `${minutes(initial)}+${increment}`
}

/** Standard estimated-duration categories (initial + 40 × increment), as used by Lichess. */
export function categoryFromClock(initial: number, increment: number): GameCategory {
  const total = initial + 40 * increment
  if (total < 30) return 'ultrabullet'
  if (total < 180) return 'bullet'
  if (total < 480) return 'blitz'
  if (total < 1500) return 'rapid'
  return 'classical'
}
