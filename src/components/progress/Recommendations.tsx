import { ArrowRight, BookOpen, Brain, CircleAlert, Flame, Sprout, TrendingUp } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { trainingPath } from '@/components/openings/labels'
import type { Recommendation, RecommendationKind } from '@/features/progress/dashboard'
import { useI18n } from '@/i18n'
import type { Messages } from '@/i18n'
import { contentText, useContentCatalogs } from '@/i18n/content'
import type { Locale } from '@/i18n/locale.store'
import { getRepertoire } from '@/openings/repertoire.registry'
import { percent } from './chart.utils'

const ICONS: Record<RecommendationKind, LucideIcon> = {
  smart: Brain,
  mistakes: CircleAlert,
  'keep-streak': Flame,
  'weak-variation': TrendingUp,
  'new-variation': Sprout,
  'first-lesson': BookOpen,
}

interface View {
  readonly title: string
  readonly body: string
  readonly action: string
  readonly to: string
}

function view(rec: Recommendation, m: Messages, locale: Locale): View {
  const r = m.progress.rec
  const content = contentText(locale, rec.openingId)
  const variation = rec.variationId === undefined ? null : (getRepertoire(rec.openingId)?.getVariation(rec.variationId) ?? null)
  const variationName = variation === null ? '' : content.variationName(variation)
  const scope = rec.variationId === undefined ? 'all' : `variation:${rec.variationId}`
  switch (rec.kind) {
    case 'smart':
      return { title: r.smart(rec.count ?? 0), body: r.smartBody, action: r.start, to: trainingPath('practice', rec.openingId, 'all', { mode: 'smart' }) }
    case 'mistakes':
      return { title: r.mistakes(rec.count ?? 0), body: r.mistakesBody, action: r.start, to: trainingPath('practice', rec.openingId, 'all', { mode: 'mistakes' }) }
    case 'keep-streak':
      return { title: r.keepStreak(rec.count ?? 0), body: r.keepStreakBody, action: r.start, to: trainingPath('practice', rec.openingId, 'all', { mode: 'smart' }) }
    case 'weak-variation':
      return {
        title: r.weakVariation(variationName),
        body: r.weakVariationBody(percent(rec.mastery ?? 0)),
        action: r.start,
        to: trainingPath('practice', rec.openingId, scope, { mode: 'guided' }),
      }
    case 'new-variation':
      return { title: r.newVariation(variationName), body: r.newVariationBody, action: r.learn, to: trainingPath('learn', rec.openingId, scope) }
    case 'first-lesson':
      return { title: r.firstLesson, body: r.firstLessonBody, action: r.learn, to: trainingPath('learn', rec.openingId, 'all', { run: false }) }
  }
}

/** Personalized next steps, each one a working link into the matching session. */
export function Recommendations({ items }: { items: readonly Recommendation[] }) {
  const { m, locale } = useI18n()
  useContentCatalogs() // re-render when the opening content's translation arrives
  if (items.length === 0) return null
  return (
    <section aria-labelledby="recommendations-title" className="flex flex-col gap-3">
      <h2 id="recommendations-title" className="text-lg font-bold">{m.progress.recommendationsTitle}</h2>
      <ul className="grid gap-3 md:grid-cols-3" data-testid="recommendations">
        {items.map((rec) => {
          const v = view(rec, m, locale)
          const Icon = ICONS[rec.kind]
          return (
            <li key={`${rec.kind}-${rec.openingId}-${rec.variationId ?? ''}`} data-kind={rec.kind}>
              <Link to={v.to} className="lift group flex h-full flex-col gap-2 rounded-xl border border-line bg-panel p-4 hover:border-fg-subtle/40">
                <span className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-fg/8 text-fg">
                    <SmoothIcon icon={Icon} className="size-5" />
                  </span>
                  <span className="text-sm font-bold">{v.title}</span>
                </span>
                <span className="text-xs leading-relaxed text-fg-muted">{v.body}</span>
                <span className="mt-auto inline-flex items-center gap-1 text-xs font-bold text-fg group-hover:underline">
                  {v.action}
                  <SmoothIcon icon={ArrowRight} className="size-3.5 rtl:rotate-180" />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
