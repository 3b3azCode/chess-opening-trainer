import { Swords, BicepsFlexed, Brain, Flame, Play, Shield, Shuffle, Sprout, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PLAY_LEVELS } from '@/play/play.levels'
import type { PlayLevel, PlayLevelId } from '@/play/play.levels'
import { playStore, usePlayStore } from '@/play/play.store'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { PageHeader } from '@/components/ui/PageHeader'
import { useI18n } from '@/i18n'

const COLORS = ['w', 'b', 'random'] as const

/** Each level's glyph; its colour comes from the `lvl-<id>` class (index.css). */
const LEVEL_ICONS: Record<PlayLevelId, LucideIcon> = {
  beginner: Sprout,
  casual: Zap,
  club: Shield,
  strong: Flame,
  maximum: BicepsFlexed,
}

function ratingText(level: PlayLevel, r: ReturnType<typeof useI18n>['m']['play']['setup']['rating']): { label: string; title: string } {
  const rating = level.rating
  if (rating.kind === 'approximate') return { label: r.approximate(rating.min, rating.max), title: r.approximateTitle }
  if (rating.kind === 'calibrated') return { label: r.calibrated(rating.elo), title: r.calibratedTitle }
  return { label: r.full, title: r.fullTitle }
}

/** Game setup: colour, opponent strength, coach on/off. Nothing else. */
export function PlaySetup() {
  const { m } = useI18n()
  const t = m.play
  const config = usePlayStore((s) => s.config)
  const set = playStore.getState().setConfig
  const colorName = { w: t.setup.white, b: t.setup.black, random: t.setup.random }

  return (
    <form
      className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-6 lg:py-8"
      onSubmit={(event) => {
        event.preventDefault()
        playStore.getState().start()
      }}
    >
      <PageHeader icon={Swords} title={t.title} subtitle={t.subtitle} />

      <div className="glass-panel flex flex-col gap-6 rounded-xl border p-4 sm:p-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t.setup.colorLabel}</legend>
          <div role="radiogroup" className="grid grid-cols-3 gap-2">
            {COLORS.map((color) => {
              const selected = config.color === color
              return (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => set({ color })}
                  className={`flex h-12 items-center justify-center gap-2 rounded-md border text-sm font-semibold transition-colors duration-200 ${
                    selected ? 'border-secondary/70 bg-secondary/15 text-fg' : 'border-fg/[0.08] bg-fg/[0.04] text-fg-muted hover:bg-fg/[0.09] hover:text-fg'
                  }`}
                >
                  {color === 'random' ? (
                    <SmoothIcon icon={Shuffle} className="size-4" />
                  ) : (
                    <span aria-hidden="true" className={`size-4 rounded-[4px] border ${color === 'w' ? 'border-fg-muted bg-white' : 'border-fg-subtle bg-[#1f1e1b]'}`} />
                  )}
                  {colorName[color]}
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t.setup.levelLabel}</legend>
          <div role="radiogroup" className="flex flex-col gap-2">
            {PLAY_LEVELS.map((level) => {
              const selected = config.level === level.id
              const text = t.setup.levels[level.id]
              const Icon = LEVEL_ICONS[level.id]
              const rating = ratingText(level, t.setup.rating)
              return (
                <button
                  key={level.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => set({ level: level.id })}
                  className={`level-card lvl-${level.id} flex items-center gap-3 rounded-md border px-3 py-2.5 text-start sm:px-4`}
                  data-testid={`level-${level.id}`}
                >
                  <span className="level-radio hidden size-4 shrink-0 sm:grid place-items-center rounded-full border-2" aria-hidden="true">
                    {selected && <span className="level-radio-dot size-1.5 rounded-full" />}
                  </span>
                  {/* Keyed on selection so the pop and glyph animation replay each time it is picked. */}
                  <span key={selected ? 'on' : 'off'} className="level-icon grid size-9 shrink-0 place-items-center rounded-lg" aria-hidden="true">
                    <SmoothIcon icon={Icon} className={`level-glyph-${level.id} size-[18px]`} strokeWidth={2.25} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{text.name}</span>
                    <span className="block text-xs text-fg-muted">{text.description}</span>
                  </span>
                  <span title={rating.title} className="level-rating shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums" data-testid={`rating-${level.id}`}>
                    {rating.label}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-fg-subtle">{t.setup.levelNote}</p>
        </fieldset>

        <label className="coach-card flex cursor-pointer items-center gap-3 rounded-md border p-3 sm:px-4" data-on={config.coach}>
          <input type="checkbox" checked={config.coach} onChange={(event) => set({ coach: event.target.checked })} className="peer sr-only" />
          <span
            key={config.coach ? 'on' : 'off'}
            className="coach-brain grid size-9 shrink-0 place-items-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-pink-400/60"
          >
            <SmoothIcon icon={Brain} className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{t.setup.coachLabel}</span>
            <span className="block text-xs text-fg-muted">{t.setup.coachDescription}</span>
          </span>
          <span aria-hidden="true" className="coach-track h-5 w-9 shrink-0 rounded-full p-0.5">
            <span className={`coach-knob block size-4 rounded-full bg-white shadow ${config.coach ? 'translate-x-4 rtl:-translate-x-4' : ''}`} />
          </span>
        </label>

        {/* Always on screen: the list scrolls behind it on short windows and phones. */}
        <div className="glass-bar sticky bottom-0 z-10 max-md:-bottom-5 -mx-4 -mb-4 rounded-b-xl border-t p-3 sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-4">
          <button data-magnetic
            type="submit"
            className="play-start flex h-12 w-full items-center justify-center gap-2 rounded-md bg-accent px-5 text-base font-semibold text-on-accent hover:bg-accent-hover"
          >
            <SmoothIcon icon={Play} filled className="size-4" />
            {t.setup.start}
          </button>
        </div>
      </div>
    </form>
  )
}
