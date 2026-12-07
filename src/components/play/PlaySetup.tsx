import { BicepsFlexed, Brain, Flame, Play, Shield, Shuffle, Sprout, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { PLAY_LEVELS } from '@/play/play.levels'
import type { PlayLevel, PlayLevelId } from '@/play/play.levels'
import { playStore, usePlayStore } from '@/play/play.store'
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
      className="mx-auto flex max-w-2xl animate-fade-up flex-col gap-6 p-4 sm:p-6 lg:p-10"
      onSubmit={(event) => {
        event.preventDefault()
        playStore.getState().start()
      }}
    >
      <header>
        <h1 className="text-3xl font-extrabold">{t.title}</h1>
        <p className="mt-2 text-base text-fg-muted">{t.subtitle}</p>
      </header>

      <div className="flex flex-col gap-6 rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6">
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
                  className={`flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition duration-200 hover:-translate-y-px active:translate-y-0 active:scale-[0.98] ${
                    selected ? 'border-accent/60 bg-accent/10 text-fg shadow-sm' : 'border-line bg-app/40 text-fg-muted hover:bg-elevated hover:text-fg'
                  }`}
                >
                  {color === 'random' ? (
                    <Shuffle className="size-4" aria-hidden="true" />
                  ) : (
                    <span aria-hidden="true" className={`size-3.5 rounded-[3px] border ${color === 'w' ? 'border-fg-muted bg-white' : 'border-line bg-[#1f1e1b]'}`} />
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
                  className={`level-card lvl-${level.id} flex items-center gap-3 rounded-lg border px-3 py-2.5 text-start sm:px-4`}
                  data-testid={`level-${level.id}`}
                >
                  <span className="level-radio grid size-4 shrink-0 place-items-center rounded-full border-2" aria-hidden="true">
                    {selected && <span className="level-radio-dot size-1.5 rounded-full" />}
                  </span>
                  {/* Keyed on selection so the pop and glyph animation replay each time it is picked. */}
                  <span key={selected ? 'on' : 'off'} className="level-icon grid size-9 shrink-0 place-items-center rounded-lg" aria-hidden="true">
                    <Icon className={`level-glyph-${level.id} size-[18px]`} strokeWidth={2.25} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{text.name}</span>
                    <span className="block text-xs text-fg-muted">{text.description}</span>
                  </span>
                  <span title={rating.title} className="level-rating shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold tabular-nums" data-testid={`rating-${level.id}`}>
                    {rating.label}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-fg-subtle">{t.setup.levelNote}</p>
        </fieldset>

        <label className="coach-card flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-app/40 p-4" data-on={config.coach}>
          <input type="checkbox" checked={config.coach} onChange={(event) => set({ coach: event.target.checked })} className="peer sr-only" />
          <span
            key={config.coach ? 'on' : 'off'}
            className="coach-brain mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-pink-400/60"
          >
            <Brain className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t.setup.coachLabel}</span>
            <span className="block text-xs text-fg-muted">{t.setup.coachDescription}</span>
          </span>
          <span aria-hidden="true" className="coach-track mt-1 h-5 w-9 shrink-0 rounded-full p-0.5">
            <span className={`coach-knob block size-4 rounded-full bg-white shadow ${config.coach ? 'translate-x-4 rtl:-translate-x-4' : ''}`} />
          </span>
        </label>

        <button
          type="submit"
          className="play-start flex h-12 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-base font-bold text-on-accent shadow-sm hover:bg-accent-hover"
        >
          <Play className="size-4 fill-current" aria-hidden="true" />
          {t.setup.start}
        </button>
      </div>
    </form>
  )
}
