/** "Features": the target of the nav link, followed by one distinct composition per feature. */
import { useI18n } from '@/i18n'
import { Reveal } from '../Reveal'
import { ScrollFillText } from '../ScrollFillText'
import { SECTION_IDS, scrollToSection } from '../scroll'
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
      <div className="mx-auto max-w-7xl px-4 pt-16 pb-4 sm:px-8 lg:pt-28">
        <div className="max-w-5xl">
          <p className="text-sm font-bold tracking-[0.2em] text-secondary uppercase">{t.kicker}</p>
          <h2 id="features-title" className="land-display mt-5 text-[clamp(2.4rem,5.6vw,4.8rem)]">
            <ScrollFillText text={t.title} />
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-fg-muted sm:text-xl">{t.body}</p>
        </div>
        <Reveal>
          <nav aria-label={t.index}>
            <ol className="mt-10 grid grid-cols-2 gap-x-5 sm:grid-cols-4 lg:mt-14 lg:grid-cols-7">
              {PARTS.map(({ id }, i) => (
                <li key={id} className="last:col-span-2 sm:last:col-span-1">
                  <a
                    href={`#part-${id}`}
                    onClick={(event) => {
                      event.preventDefault()
                      scrollToSection(`part-${id}`)
                    }}
                    className="group flex h-full min-h-16 flex-col gap-1.5 border-t border-line py-3 transition-colors hover:border-secondary focus-visible:outline-2 focus-visible:outline-secondary"
                  >
                    <span className="font-notation text-xs text-secondary" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="text-sm font-semibold text-fg-muted transition-colors group-hover:text-fg">{t[id].kicker}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </Reveal>
      </div>
      {PARTS.map(({ id, Component }, i) => (
        <article key={id} id={`part-${id}`} tabIndex={-1} aria-labelledby={`feature-${id}`} className={`land-feature relative scroll-mt-14 outline-none overflow-x-clip ${i % 2 === 1 ? 'land-feature-alt' : ''}`}>
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-8 sm:py-16 lg:py-20">
            <Component />
          </div>
        </article>
      ))}
    </section>
  )
}
