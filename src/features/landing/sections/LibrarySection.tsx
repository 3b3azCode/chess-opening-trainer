/** 01 Opening library: variation cards drive one board; pieces glide from line to line. */
import { Check, Swords } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import { buildFrames } from '../demo/demo-line'
import { DemoBoard } from '../demo/DemoBoard'
import { LIBRARY_LINES } from '../demo/lines'
import type { LibraryLineId } from '../demo/lines'
import { useAutoCycle } from '../demo/useAutoCycle'
import { Reveal } from '../Reveal'
import { SectionIntro } from './SectionIntro'

const ORDER: readonly LibraryLineId[] = ['giuocoPiano', 'twoKnights', 'friedLiver', 'evans', 'shilling']

function notation(sans: readonly string[]): string {
  return sans.map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}.${san}` : san)).join(' ')
}

export function LibrarySection() {
  const { m } = useI18n()
  const t = m.landing.features.library
  const finals = useMemo(() => ORDER.map((id) => buildFrames(LIBRARY_LINES[id]).at(-1)!), [])
  const { ref, index, select } = useAutoCycle<HTMLDivElement>(ORDER.length, 3400)
  const active = ORDER[index]!
  const frame = finals[index]!

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-5">
        <SectionIntro index={1} kicker={t.kicker} title={t.title} body={t.body} id="feature-library">
          <ul className="mt-8 flex flex-col gap-3">
            {t.points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-fg-muted">
                <SmoothIcon icon={Check} className="mt-1 size-4 shrink-0 text-secondary" />
                {point}
              </li>
            ))}
          </ul>
        </SectionIntro>
      </div>

      <Reveal className="lg:col-span-7" delay={120}>
        <div ref={ref} className="land-panel relative grid grid-cols-1 gap-5 rounded-[28px] p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] sm:p-6">
          <div className="relative">
            <DemoBoard
              pieces={frame.pieces}
              label={t.boardLabel(t.lines[active])}
              highlights={frame.move === null ? [] : [{ square: frame.move.from, tone: 'move' }, { square: frame.move.to, tone: active === 'shilling' ? 'bad' : 'move' }]}
              className="overflow-hidden rounded-2xl shadow-xl"
            />
          </div>
          <ul className="flex flex-col gap-2" aria-label={t.kicker}>
            {ORDER.map((id, i) => {
              const selected = i === index
              const sans = LIBRARY_LINES[id]
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => select(i)}
                    aria-pressed={selected}
                    className={`land-card group flex w-full flex-col items-start gap-1 rounded-2xl border px-4 py-3 text-start transition-[background-color,border-color,transform] duration-300 ${
                      selected ? 'border-secondary/60 bg-secondary/10' : 'border-line/70 bg-panel/40 hover:border-fg-subtle/60 hover:bg-panel/70'
                    }`}
                  >
                    <span className="flex w-full items-center gap-2">
                      <span className={`font-semibold ${selected ? 'text-fg' : 'text-fg-muted group-hover:text-fg'}`}>{t.lines[id]}</span>
                      {id === 'shilling' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 px-2 py-0.5 text-[11px] font-bold text-danger">
                          <SmoothIcon icon={Swords} className="size-3" />
                          {t.trap}
                        </span>
                      )}
                      <span className="ms-auto text-xs text-fg-subtle">{t.moves(Math.ceil(sans.length / 2))}</span>
                    </span>
                    <bdi dir="ltr" className={`block w-full truncate font-notation text-xs ${selected ? 'text-fg-muted' : 'text-fg-subtle'}`}>
                      {notation(sans)}
                    </bdi>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </Reveal>
    </div>
  )
}
