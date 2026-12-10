import { Brain, ChevronDown, Lightbulb, Play } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import { LinePlayback } from '@/components/openings/LinePlayback'
import type { QueueKind } from '@/features/training/reviewQueue'
import { ReviewQueuePanel } from './ReviewQueuePanel'
import { ScopeProgress } from '@/components/progress/ScopeProgress'
import { keyToFen } from '@/openings/position-key'
import { getRepertoire, listOpenings } from '@/openings/repertoire.registry'
import type { RepertoireService } from '@/openings/repertoire.service'
import {
  defaultConfig,
  defaultTeachingLine,
  OPPONENT_DELAY_OPTIONS,
  parseScope,
  ROUND_OPTIONS,
  scopeToParam,
  STRATEGIES,
  teachableLines,
  validateConfig,
} from '@/training/training.config'
import type { OpponentStrategyId, ScopeSelection, TrainingConfig, TrainingMode } from '@/training/training.types'

interface TrainingSetupProps {
  /** Initial values (from the URL or the previous session). */
  initial: TrainingConfig
  /** Modes offered by the page (Practice: guided and drill; Learn: learn). */
  modes: readonly TrainingMode[]
  onStart: (config: TrainingConfig) => void
  /** Practice only: start a Smart Practice / Mistake Review session for the selected opening and scope. */
  onStartQueue?: (kind: QueueKind, config: TrainingConfig) => void
}

/**
 * Session configuration form. Every option maps to real data: scopes are variations and
 * categories of the registered opening, lesson lines are its repertoire lines. Invalid
 * combinations are reported and block the start button.
 */
export function TrainingSetup({ initial, modes, onStart, onStartQueue }: TrainingSetupProps) {
  const { m } = useI18n()
  const [config, setConfig] = useState<TrainingConfig>(initial)
  const repertoire = getRepertoire(config.openingId)
  const issues = validateConfig(config, repertoire)
  const update = (patch: Partial<TrainingConfig>): void => setConfig((current) => ({ ...current, ...patch }))

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-x-6 gap-y-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:p-8">
    <header className="flex animate-fade-up items-center gap-4 lg:col-span-2">
      <img src={config.mode === 'learn' ? '/icons/nav/learn.svg' : '/icons/nav/practice.svg'} alt="" className="size-12 shrink-0" />
      <div>
        <h1 className="text-3xl font-extrabold">{m.training.modes[config.mode]}</h1>
        <p className="mt-1 text-base text-fg-muted">{m.training.modeDescriptions[config.mode]}</p>
      </div>
    </header>
    <form
      className="stagger flex min-w-0 flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (issues.length === 0) onStart(config)
      }}
    >
      {onStartQueue !== undefined && repertoire !== null && (
        <ReviewQueuePanel repertoire={repertoire} scope={config.scope} onStart={(kind) => onStartQueue(kind, config)} />
      )}

      <div className="flex flex-col gap-5 rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6">

        {modes.length > 1 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">{m.nav['/practice']?.label}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {modes.map((mode) => {
                const Icon = MODE_ICONS[mode]
                const selected = config.mode === mode
                return (
                  <label
                    key={mode}
                    className={`relative flex cursor-pointer flex-col gap-2 rounded-lg border p-4 transition duration-200 focus-within:ring-2 focus-within:ring-accent/40 ${
                      selected ? 'border-accent/60 bg-accent/10 shadow-sm' : 'border-line bg-app/40 hover:border-line hover:bg-elevated'
                    }`}
                  >
                    <input
                      type="radio"
                      name="training-mode"
                      value={mode}
                      checked={selected}
                      onChange={() => {
                        const base = defaultConfig(config.openingId, mode, config.side)
                        update({ mode, hintsEnabled: base.hintsEnabled })
                      }}
                      className="sr-only"
                    />
                    <span className={`grid size-10 place-items-center rounded-lg ${selected ? 'bg-accent text-on-accent' : 'bg-fg/5 text-fg-muted'}`}>
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="text-base font-bold">{m.training.modes[mode]}</span>
                    <span className="text-xs leading-relaxed text-fg-muted">{m.training.modeDescriptions[mode]}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}

        <Field label={m.training.setup.opening} hint={repertoire === null ? undefined : m.training.setup.sideOnly(repertoire.opening.trainingSide)}>
          {(id) => (
            <select
              id={id}
              value={config.openingId}
              onChange={(event) => {
                const next = defaultConfig(event.target.value, config.mode, config.side)
                setConfig({ ...next, hintsEnabled: config.hintsEnabled && config.mode !== 'drill' })
              }}
              className={SELECT}
            >
              {listOpenings().map((opening) => (
                <OpeningOption key={opening.id} id={opening.id} name={opening.name} />
              ))}
            </select>
          )}
        </Field>

        {repertoire !== null && (
          <>
            <ScopeField
              repertoire={repertoire}
              scope={config.scope}
              onChange={(scope) =>
                setConfig((current) => withoutLine({
                  ...current,
                  scope,
                  startFrom: scope.kind === 'variation' ? current.startFrom : 'standard',
                }))
              }
            />

            <ScopeProgress repertoire={repertoire} scope={config.scope} name={m.training.setup.scope} variant="full" showLines={config.mode === 'learn'} className="-mt-1" />

            {config.mode === 'learn' && <LessonLineField repertoire={repertoire} config={config} onChange={(lineId) => update({ lineId })} />}

            <details className="group rounded-lg border border-line bg-app/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-fg-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
                {m.training.setup.advanced}
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
                {config.mode !== 'learn' && (
                  <>
                <Field label={m.training.setup.strategy} hint={m.training.strategyDescriptions[config.strategy]}>
                  {(id) => (
                    <select
                      id={id}
                      value={config.strategy}
                      onChange={(event) => update({ strategy: event.target.value as OpponentStrategyId })}
                      className={SELECT}
                    >
                      {STRATEGIES.map((strategy) => (
                        <option key={strategy} value={strategy}>
                          {m.training.strategies[strategy]}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={m.training.setup.length}>
                  {(id) => (
                    <select
                      id={id}
                      value={config.length.kind === 'all-lines' ? 'all' : String(config.length.count)}
                      onChange={(event) =>
                        update({
                          length:
                            event.target.value === 'all'
                              ? { kind: 'all-lines' }
                              : { kind: 'rounds', count: Number(event.target.value) },
                        })
                      }
                      className={SELECT}
                    >
                      {ROUND_OPTIONS.map((count) => (
                        <option key={count} value={count}>
                          {m.training.setup.rounds(count)}
                        </option>
                      ))}
                      <option value="all">{m.training.setup.allLines}</option>
                    </select>
                  )}
                </Field>
                <Toggle
                  label={m.training.setup.traps}
                  checked={config.includeTraps}
                  onChange={(includeTraps) => update({ includeTraps })}
                />
                  </>
                )}
            <Field label={m.training.setup.startFrom}>
              {(id) => (
                <select
                  id={id}
                  value={config.startFrom}
                  disabled={config.scope.kind !== 'variation'}
                  onChange={(event) => update({ startFrom: event.target.value === 'variation-start' ? 'variation-start' : 'standard' })}
                  className={SELECT}
                >
                  <option value="standard">{m.training.setup.startStandard}</option>
                  <option value="variation-start">{m.training.setup.startVariation}</option>
                </select>
              )}
            </Field>

            <Field label={m.training.setup.delay}>
              {(id) => (
                <select
                  id={id}
                  value={config.opponentDelayMs}
                  onChange={(event) => update({ opponentDelayMs: Number(event.target.value) })}
                  className={SELECT}
                >
                  {OPPONENT_DELAY_OPTIONS.map((delay) => (
                    <option key={delay} value={delay}>
                      {m.training.setup.delayValue(delay)}
                    </option>
                  ))}
                </select>
              )}
            </Field>

            <div className="flex flex-col gap-2.5">
              {config.mode === 'guided' && (
                <Toggle label={m.training.setup.hints} checked={config.hintsEnabled} onChange={(hintsEnabled) => update({ hintsEnabled })} />
              )}
              <Toggle label={m.training.setup.badges} checked={config.showBadges} onChange={(showBadges) => update({ showBadges })} />
              <Toggle
                label={m.training.setup.engine}
                hint={m.training.setup.engineNote}
                checked={config.engineFeedback}
                onChange={(engineFeedback) => update({ engineFeedback })}
              />
            </div>
              </div>
            </details>
          </>
        )}

        {issues.length > 0 && (
          <ul role="alert" className="flex flex-col gap-1 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {issues.map((issue) => (
              <li key={issue}>{m.training.setup.issues[issue]}</li>
            ))}
          </ul>
        )}

        <button
          type="submit"
          disabled={issues.length > 0}
          className="flex h-12 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-base font-bold text-on-accent shadow-sm transition hover:bg-accent-hover active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play className="size-4 fill-current" aria-hidden="true" />
          {m.training.setup.start}
        </button>
      </div>
    </form>
    {repertoire !== null && <SetupPreview repertoire={repertoire} config={config} />}
    </div>
  )
}

/** Live board on the side: plays the line the session will start with (lesson line or principal line of the scope). */
function SetupPreview({ repertoire, config }: { repertoire: RepertoireService; config: TrainingConfig }) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const line =
    (config.mode === 'learn' && config.lineId !== undefined ? repertoire.getLine(config.lineId) : null) ??
    defaultTeachingLine(repertoire, config.scope, config.side)
  if (line === null || line.plies.length === 0) return null
  const first = line.plies[0]
  const name = content.lineName(line)
  return (
    <aside className="animate-fade-up rounded-xl border border-line bg-panel p-4 shadow-sm [animation-delay:120ms] lg:sticky lg:top-6" data-testid="setup-preview">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-fg-subtle">{m.training.setup.previewTitle}</h2>
        <span className="text-xs text-fg-subtle">{m.training.setup.previewMoves(line.plies.length)}</span>
      </div>
      <p className="mb-3 line-clamp-2 text-sm font-bold">{name}</p>
      <LinePlayback
        id="setup-preview-board"
        startFen={keyToFen(first?.fromKey ?? line.startKey)}
        plies={line.plies}
        orientation={config.side}
        label={m.training.setup.previewLabel(name)}
      />
    </aside>
  )
}

/** The lesson line belongs to a scope: drop it when the scope changes. */
function withoutLine(config: TrainingConfig): TrainingConfig {
  const copy = { ...config }
  delete (copy as { lineId?: string }).lineId
  return copy
}

const MODE_ICONS: Readonly<Record<TrainingMode, LucideIcon>> = {
  guided: Lightbulb,
  drill: Brain,
  learn: Lightbulb,
  review: Brain,
}

const SELECT =
  'h-10 w-full rounded-md border border-line bg-elevated px-3 text-sm text-fg focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-50'

function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children(id)}
      {hint !== undefined && <p className="text-xs text-fg-subtle">{hint}</p>}
    </div>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-accent"
      />
      <span>
        <span className="font-semibold">{label}</span>
        {hint !== undefined && <span className="block text-xs text-fg-subtle">{hint}</span>}
      </span>
    </label>
  )
}

function OpeningOption({ id, name }: { id: string; name: string }) {
  const content = useContent(id)
  return <option value={id}>{content.openingName(name)}</option>
}

function ScopeField({
  repertoire,
  scope,
  onChange,
}: {
  repertoire: RepertoireService
  scope: ScopeSelection
  onChange: (scope: ScopeSelection) => void
}) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const variations = repertoire.getVariations()
  return (
    <Field label={m.training.setup.scope}>
      {(id) => (
        <select
          id={id}
          value={scopeToParam(scope)}
          onChange={(event) => onChange(parseScope(event.target.value) ?? { kind: 'all' })}
          className={SELECT}
        >
          <option value="all">{m.training.setup.scopeAll}</option>
          {repertoire.opening.categories.map((category) => (
            <optgroup key={category.id} label={content.categoryName(category)}>
              <option value={scopeToParam({ kind: 'category', categoryId: category.id })}>
                {m.training.setup.group(content.categoryName(category))}
              </option>
              {variations
                .filter((variation) => variation.category === category.id)
                .map((variation) => (
                  <option key={variation.id} value={scopeToParam({ kind: 'variation', variationId: variation.id })}>
                    {'\u00a0\u00a0'.repeat(repertoire.getAncestry(variation.id).length - 1)}
                    {content.variationName(variation)}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      )}
    </Field>
  )
}

function LessonLineField({
  repertoire,
  config,
  onChange,
}: {
  repertoire: RepertoireService
  config: TrainingConfig
  onChange: (lineId: string) => void
}) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const lines = useMemo(() => teachableLines(repertoire, config.scope, config.side), [repertoire, config.scope, config.side])
  const fallback = defaultTeachingLine(repertoire, config.scope, config.side)
  if (lines.length === 0) return null
  return (
    <Field label={m.training.setup.line}>
      {(id) => (
        <select id={id} value={config.lineId ?? fallback?.id ?? ''} onChange={(event) => onChange(event.target.value)} className={SELECT}>
          {lines.map((line) => (
            <option key={line.id} value={line.id}>
              {content.lineName(line)}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
