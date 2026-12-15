/** Form controls of the Settings page. Native inputs underneath, so keyboard and screen readers just work. */
import { useId } from 'react'
import type { ReactNode } from 'react'

export function SettingsSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-line bg-panel p-5 shadow-sm sm:p-6">
      <h2 id={id} className="text-lg font-bold">{title}</h2>
      {hint !== undefined && <p className="mt-1 text-sm text-fg-muted">{hint}</p>}
      <div className="mt-5 flex flex-col gap-6">{children}</div>
    </section>
  )
}

interface Choice<T extends string> {
  readonly value: T
  readonly label: string
  readonly lang?: string
  readonly art?: ReactNode
}

interface ChoiceCardsProps<T extends string> {
  readonly legend: string
  readonly value: T
  readonly choices: readonly Choice<T>[]
  readonly onChange: (value: T) => void
}

/** One-of-many choice shown as cards. */
export function ChoiceCards<T extends string>({ legend, value, choices, onChange }: ChoiceCardsProps<T>) {
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2.5">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className="relative flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-app/50 px-3.5 py-2 text-sm font-semibold transition-colors hover:border-fg-subtle has-checked:border-secondary has-checked:bg-secondary/12 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary"
          >
            <input type="radio" name={name} value={choice.value} checked={choice.value === value} onChange={() => onChange(choice.value)} className="sr-only" />
            {choice.art}
            <span lang={choice.lang} dir="auto">{choice.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface SwitchRowProps {
  readonly label: string
  readonly hint: string
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
}

export function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps) {
  const id = useId()
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-6">
      <span>
        <span id={id} className="block text-sm font-semibold">{label}</span>
        <span id={`${id}-hint`} className="mt-0.5 block text-sm text-fg-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="settings-switch"
      />
    </label>
  )
}

interface SliderRowProps {
  readonly label: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  /** Shown and announced value; a percentage when omitted. */
  readonly display?: string
  readonly onChange: (value: number) => void
}

export function SliderRow({ label, value, min, max, step, display = `${Math.round(value * 100)}%`, onChange }: SliderRowProps) {
  const id = useId()
  return (
    <div className="grid grid-cols-[6rem_minmax(0,1fr)_2.5rem] items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_3rem] sm:gap-4" data-swipe-ignore>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full cursor-pointer accent-secondary"
      />
      <span className="text-end text-sm text-fg-muted tabular-nums" dir="ltr" aria-hidden="true">{display}</span>
    </div>
  )
}
