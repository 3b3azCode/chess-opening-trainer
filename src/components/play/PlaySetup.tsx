import { Brain, Play, Shuffle } from 'lucide-react'
import { PLAY_LEVELS } from '@/play/play.levels'
import type { PlayLevelId } from '@/play/play.levels'
import { playStore, usePlayStore } from '@/play/play.store'
import { useI18n } from '@/i18n'

const COLORS = ['w', 'b', 'random'] as const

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
                  className={`flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition ${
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
              const text = t.setup.levels[level.id as PlayLevelId]
              return (
                <button
                  key={level.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => set({ level: level.id })}
                  className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-start transition ${
                    selected ? 'border-accent/60 bg-accent/10 shadow-sm' : 'border-line bg-app/40 hover:bg-elevated'
                  }`}
                >
                  <span className={`grid size-4 shrink-0 place-items-center rounded-full border-2 ${selected ? 'border-accent' : 'border-fg-subtle'}`} aria-hidden="true">
                    {selected && <span className="size-1.5 rounded-full bg-accent" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">{text.name}</span>
                    <span className="block text-xs text-fg-muted">{text.description}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-fg-subtle">{t.setup.levelNote}</p>
        </fieldset>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-app/40 p-4">
          <input type="checkbox" checked={config.coach} onChange={(event) => set({ coach: event.target.checked })} className="peer sr-only" />
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-fg/5 text-fg-muted peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50">
            <Brain className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t.setup.coachLabel}</span>
            <span className="block text-xs text-fg-muted">{t.setup.coachDescription}</span>
          </span>
          <span aria-hidden="true" className="mt-1 h-5 w-9 shrink-0 rounded-full bg-elevated p-0.5 transition-colors peer-checked:bg-accent">
            <span className={`block size-4 rounded-full bg-white shadow transition-transform ${config.coach ? 'translate-x-4 rtl:-translate-x-4' : ''}`} />
          </span>
        </label>

        <button
          type="submit"
          className="flex h-12 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-base font-bold text-on-accent shadow-sm transition hover:bg-accent-hover active:translate-y-0"
        >
          <Play className="size-4 fill-current" aria-hidden="true" />
          {t.setup.start}
        </button>
      </div>
    </form>
  )
}
