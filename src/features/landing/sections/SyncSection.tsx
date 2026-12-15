/** 07 Your progress, everywhere: one position on a laptop and a phone, linked by the sync. */
import { Check, Cloud } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import { buildFrames } from '../demo/demo-line'
import { DemoBoard } from '../demo/DemoBoard'
import { HERO_LINE } from '../demo/lines'
import { Reveal } from '../Reveal'
import { SectionIntro } from './SectionIntro'

export function SyncSection() {
  const { m } = useI18n()
  const t = m.landing.features.sync
  const frame = useMemo(() => buildFrames(HERO_LINE.slice(0, 6)).at(-1)!, [])
  const last = frame.move!
  const highlights = [{ square: last.from, tone: 'move' as const }, { square: last.to, tone: 'move' as const }]

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:order-2 lg:col-span-5">
        <SectionIntro index={7} kicker={t.kicker} title={t.title} body={t.body} id="feature-sync">
          <ul className="mt-8 grid gap-2.5 sm:grid-cols-2">
            {t.items.map((item) => (
              <li key={item} className="flex items-center gap-2.5 font-medium">
                <span className="grid size-6 place-items-center rounded-full bg-secondary/15 text-secondary">
                  <SmoothIcon icon={Check} className="size-3.5" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </SectionIntro>
      </div>

      <Reveal className="lg:order-1 lg:col-span-7" delay={100}>
        <div className="relative mx-auto max-w-2xl pb-10 sm:pb-0" aria-hidden="true">
          {/* Laptop */}
          <div className="land-device rounded-t-[18px] border border-line bg-[#0b0d10] p-2 shadow-2xl sm:p-3">
            <div className="flex aspect-[16/10] overflow-hidden rounded-lg bg-app">
              <div className="flex w-[14%] flex-col items-center gap-2 border-e border-line bg-sidebar py-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className={`size-3.5 rounded ${i === 1 ? 'bg-secondary' : 'bg-elevated'}`} />
                ))}
              </div>
              <div className="flex flex-1 items-center gap-3 p-3">
                <DemoBoard pieces={frame.pieces} highlights={highlights} label="" className="h-full w-auto overflow-hidden rounded-md" />
                <div className="flex h-full flex-1 flex-col gap-2 py-1">
                  <span className="h-2.5 w-2/3 rounded bg-elevated" />
                  <span className="h-2 w-1/2 rounded bg-elevated/70" />
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {HERO_LINE.slice(0, 6).map((san, i) => (
                      <span key={i} className={`rounded px-1.5 py-1 font-notation text-[9px] ${i === 5 ? 'bg-secondary/20 text-fg' : 'bg-elevated/60 text-fg-muted'}`} dir="ltr">
                        {san}
                      </span>
                    ))}
                  </div>
                  <span className="mt-auto h-6 rounded-md bg-secondary/80" />
                </div>
              </div>
            </div>
          </div>
          <div className="mx-auto h-3 w-[108%] -translate-x-[3.7%] rounded-b-xl border border-t-0 border-line bg-elevated" />

          {/* Phone */}
          <div className="land-device land-float-a absolute -bottom-2 end-[-4%] w-[30%] min-w-[110px] rounded-[22px] border border-line bg-[#0b0d10] p-1.5 shadow-2xl sm:-bottom-10 sm:end-[-6%]">
            <div className="flex flex-col gap-1.5 overflow-hidden rounded-[17px] bg-app p-1.5 pb-3">
              <span className="mx-auto mb-1 h-1 w-8 rounded-full bg-line" />
              <DemoBoard pieces={frame.pieces} highlights={highlights} label="" className="overflow-hidden rounded-md" />
              <span className="mt-1 h-1.5 w-2/3 rounded bg-elevated" />
              <span className="h-4 rounded bg-secondary/80" />
            </div>
          </div>

          {/* Sync link */}
          <span className="land-sync absolute top-[42%] end-[14%] inline-flex items-center gap-1.5 rounded-full border border-secondary/40 bg-panel/90 px-3 py-1.5 text-xs font-bold text-secondary shadow-xl backdrop-blur">
            <SmoothIcon icon={Cloud} className="size-3.5" />
            {t.synced}
          </span>
        </div>
      </Reveal>
    </div>
  )
}
