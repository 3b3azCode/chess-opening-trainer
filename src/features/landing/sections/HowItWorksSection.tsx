/** "How it works": four numbered steps on a timeline that draws itself on scroll. */
import { BookOpen, Brain, Swords, UserPlus } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useI18n } from '@/i18n'
import { Reveal } from '../Reveal'
import { SECTION_IDS } from '../scroll'
import { useSeen } from '../useSeen'

const ICONS: readonly LucideIcon[] = [UserPlus, BookOpen, Brain, Swords]

export function HowItWorksSection() {
  const { m } = useI18n()
  const t = m.landing.howItWorks
  const { ref, seen } = useSeen<HTMLOListElement>()

  return (
    <section id={SECTION_IDS.howItWorks} tabIndex={-1} aria-labelledby="how-title" className="relative scroll-mt-20 overflow-x-clip outline-none">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-20 lg:py-24">
        <Reveal className="max-w-3xl">
          <p className="text-sm font-bold tracking-[0.2em] text-secondary uppercase">{t.kicker}</p>
          <h2 id="how-title" className="land-display mt-5 text-[clamp(2.2rem,5vw,4.2rem)]">
            {t.title}
          </h2>
        </Reveal>

        <ol ref={ref} className={`land-steps relative mt-10 grid grid-cols-1 gap-8 sm:mt-16 md:grid-cols-2 lg:grid-cols-4 lg:gap-6 ${seen ? 'is-seen' : ''}`}>
          <span className="land-steps-line absolute start-0 end-0 top-7 hidden h-px lg:block" aria-hidden="true" />
          {t.steps.map((step, i) => {
            const Icon = ICONS[i]!
            return (
              <li key={step.title} className="land-step relative grid grid-cols-[3.5rem_1fr] items-start gap-x-5 sm:flex sm:flex-col" style={{ '--i': i } as CSSProperties}>
                <span className="relative z-10 grid size-14 place-items-center rounded-2xl border border-line bg-panel text-secondary shadow-xl">
                  <SmoothIcon icon={Icon} className="size-6" />
                  <span className="absolute -top-2 -end-2 grid size-6 place-items-center rounded-full bg-secondary font-notation text-[11px] font-bold text-on-secondary" aria-hidden="true">
                    {i + 1}
                  </span>
                </span>
                <div className="sm:mt-6">
                  <h3 className="text-xl font-bold">{step.title}</h3>
                  <p className="mt-2 leading-relaxed text-fg-muted">{step.body}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
