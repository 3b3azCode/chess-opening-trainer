import { ChevronDown, GraduationCap, Play, Target } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { PageHeader } from '@/components/ui/PageHeader'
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
 * Session configuration form: one question (what to train) and one button; the rest has good
 * defaults and waits behind "More options". Every option maps to real data: scopes are variations and
 * categories of the registered opening, lesson lines are its repertoire lines. Invalid
 * combinations are reported and block the start button.
 */
export function TrainingSetup({ initial, modes, onStart, onStartQueue }: TrainingSetupProps) {
  const { m } = useI18n()
  const [config, setConfig] = useState<TrainingConfig>(initial)
  const repertoire = getRepertoire(config.openingId)
  const openings = listOpenings()
  const learning = config.mode === 'learn'
  const issues = validateConfig(config, repertoire)
  const update = (patch: Partial<TrainingConfig>): void => setConfig((current) => ({ ...current, ...patch }))

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        icon={learning ? GraduationCap : Target}
        title={m.nav[learning ? '/learn' : '/practice']?.label ?? ''}
        subtitle={learning ? m.training.modeDescriptions.learn : m.training.setup.practiceSubtitle}
      />

      {onStartQueue !== undefined && repertoire !== null && (
        <ReviewQueuePanel repertoire={repertoire} onStart={(kind) => onStartQueue(kind, { ...config, scope: { kind: 'all' } })} />
      )}

      <div className="grid animate-fade-up items-start gap-8 rounded-2xl border border-line bg-panel p-5 shadow-sm sm:p-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10 lg:p-8">
        <form
          className="flex min-w-0 flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault()
            if (issues.length === 0) onStart(config)
          }}
        >
          {/* One registered opening is not a choice: the field appears with the second one. */}
          {(openings.length > 1 || repertoire === null) && (
            <Field label={m.training.setup.opening}>
              {(id) => (
                <select
                  id={id}
                  value={config.openingId}
                  onChange={(event) => {
                    const chosen = openings.find((opening) => opening.id === event.target.value)
                    const next = defaultConfig(event.target.value, config.mode, chosen?.trainingSide ?? config.side)
                    setConfig({ ...next, hintsEnabled: config.hintsEnabled && config.mode !== 'drill' })
                  }}
                  className={SELECT}
                >
                  {openings.map((opening) => (
                    <OpeningOption key={opening.id} id={opening.id} name={opening.name} />
                  ))}
                </select>
              )}
            </Field>
          )}

          {repertoire !== null && (
            <>
              <div className="flex flex-col gap-2">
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

                <ScopeProgress repertoire={repertoire} scope={config.scope} name={m.training.setup.scope} variant="text" showLines={learning} />
              </div>

              {modes.length > 1 && <ModeField modes={modes} value={config.mode} onChange={(mode) => update({ mode, hintsEnabled: defaultConfig(config.openingId, mode, config.side).hintsEnabled })} />}

              {learning && <LessonLineField repertoire={repertoire} config={config} onChange={(lineId) => update({ lineId })} />}
            </>
          )}

          {issues.length > 0 && (
            <ul role="alert" className="flex flex-col gap-1 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
              {issues.map((issue) => (
                <li key={issue}>{m.training.setup.issues[issue]}</li>
              ))}
            </ul>
          )}

          <button data-magnetic
            type="submit"
            disabled={issues.length > 0}
            className="flex h-12 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-base font-bold text-on-accent shadow-sm transition hover:bg-accent-hover active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SmoothIcon icon={Play} filled className="size-4" />
            {m.training.setup.start}
          </button>

          {repertoire !== null && (
              <details className="group -mt-2">
                <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-fg-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
                  {m.training.setup.advanced}
                  <SmoothIcon icon={ChevronDown} className="size-4 transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-2 flex flex-col gap-5 border-t border-line pt-5">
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
              {/* Only a single variation has a start of its own. */}
              {config.scope.kind === 'variation' && (
                <Field label={m.training.setup.startFrom}>
                  {(id) => (
                    <select
                      id={id}
                      value={config.startFrom}
                      onChange={(event) => update({ startFrom: event.target.value === 'variation-start' ? 'variation-start' : 'standard' })}
                      className={SELECT}
                    >
                      <option value="standard">{m.training.setup.startStandard}</option>
                      <option value="variation-start">{m.training.setup.startVariation}</option>
                    </select>
                  )}
                </Field>
              )}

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
          )}
        </form>
        {repertoire !== null && <SetupPreview repertoire={repertoire} config={config} />}
      </div>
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
    <aside className="mx-auto w-full max-w-80 max-sm:hidden lg:max-w-none" data-testid="setup-preview">
      <LinePlayback
        id="setup-preview-board"
        startFen={keyToFen(first?.fromKey ?? line.startKey)}
        plies={line.plies}
        orientation={config.side}
        label={m.training.setup.previewLabel(name)}
        hideCaption
      />
      <p className="mt-3 line-clamp-2 text-center text-sm text-fg-muted">{name}</p>
    </aside>
  )
}

/** The lesson line belongs to a scope: drop it when the scope changes. */
function withoutLine(config: TrainingConfig): TrainingConfig {
  const copy = { ...config }
  delete (copy as { lineId?: string }).lineId
  return copy
}

const SELECT =
  'h-12 w-full rounded-xl border border-line bg-elevated ps-3 pe-9 text-sm text-fg focus:border-fg-subtle focus:outline-none disabled:cursor-not-allowed disabled:opacity-50'

/** Guided or drill: one quiet switch, and one sentence about the chosen one only. */
function ModeField({ modes, value, onChange }: { modes: readonly TrainingMode[]; value: TrainingMode; onChange: (mode: TrainingMode) => void }) {
  const { m } = useI18n()
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{m.training.setup.mode}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line bg-app/50 p-1">
        {modes.map((mode) => (
          <label
            key={mode}
            className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold text-fg-muted transition-colors hover:text-fg has-checked:bg-elevated has-checked:text-fg has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-secondary"
          >
            <input type="radio" name={name} value={mode} checked={mode === value} onChange={() => onChange(mode)} className="sr-only" />
            {m.training.modes[mode]}
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm text-fg-muted" aria-live="polite">{m.training.modeDescriptions[value]}</p>
    </fieldset>
  )
}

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
        className="mt-0.5 size-4 shrink-0 accent-secondary"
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
