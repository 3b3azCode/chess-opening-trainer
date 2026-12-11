/** "Features": the target of the nav link, followed by one distinct composition per feature. */
import { useI18n } from '@/i18n'
import { Reveal } from '../Reveal'
import { SECTION_IDS } from '../scroll'
import { LearnSection } from './LearnSection'
import { LibrarySection } from './LibrarySection'
import { PlaySection } from './PlaySection'
import { PracticeSection } from './PracticeSection'
import { ProgressSection } from './ProgressSection'
import { ReviewSection } from './ReviewSection'
import { SyncSection } from './SyncSection'

const PARTS = [
  { id: 'library', Component: LibrarySection },
  { id: 'learn', Component: LearnSection },
  { id: 'practice', Component: PracticeSection },
  { id: 'play', Component: PlaySection },
  { id: 'review', Component: ReviewSection },
  { id: 'progress', Component: ProgressSection },
  { id: 'sync', Component: SyncSection },
] as const

export function FeaturesSection() {
  const { m } = useI18n()
  const t = m.landing.features
  return (
    <section id={SECTION_IDS.features} tabIndex={-1} aria-labelledby="features-title" className="relative scroll-mt-20 outline-none">
      <div className="mx-auto max-w-7xl px-4 pt-28 pb-10 sm:px-8 lg:pt-36">
        <Reveal className="max-w-4xl">
          <p className="text-sm font-bold tracking-[0.2em] text-accent uppercase">{t.kicker}</p>
          <h2 id="features-title" className="land-display mt-5 text-[clamp(2.4rem,5.6vw,4.8rem)]">
            {t.title}
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-fg-muted sm:text-xl">{t.body}</p>
        </Reveal>
      </div>
      {PARTS.map(({ id, Component }, i) => (
        <article key={id} aria-labelledby={`feature-${id}`} className={`land-feature relative overflow-x-clip ${i % 2 === 1 ? 'land-feature-alt' : ''}`}>
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8 lg:py-28">
            <Component />
          </div>
        </article>
      ))}
    </section>
  )
}
