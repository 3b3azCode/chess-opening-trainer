import type { Locale } from './locale.store'

/** "in 3 hours", "tomorrow", "in 4 days" (or "… ago" for the past) in the UI language. */
export function relativeTime(locale: Locale, target: number, now: number): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const diff = target - now
  const sign = diff < 0 ? -1 : 1
  const minutes = Math.max(1, Math.round(Math.abs(diff) / 60_000))
  if (minutes < 60) return format.format(sign * minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (hours < 24) return format.format(sign * hours, 'hour')
  return format.format(sign * Math.round(hours / 24), 'day')
}
