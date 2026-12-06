import { Check, X } from 'lucide-react'
import { useI18n } from '@/i18n'

interface CapabilityCheck {
  label: string
  ok: boolean
}

type NavigatorWithMemory = Navigator & { deviceMemory?: number }

export function HomePage() {
  const { m } = useI18n()
  const checks: CapabilityCheck[] = [
    { label: m.home.checkIsolated, ok: window.crossOriginIsolated === true },
    { label: m.home.checkSab, ok: typeof SharedArrayBuffer !== 'undefined' },
    { label: m.home.checkWasm, ok: typeof WebAssembly !== 'undefined' },
    { label: m.home.checkWorkers, ok: typeof Worker !== 'undefined' },
  ]

  const cores = navigator.hardwareConcurrency
  const memory = (navigator as NavigatorWithMemory).deviceMemory

  return (
    <div className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold">{m.home.title}</h1>
      <p className="mt-2 text-sm text-fg-muted">
        {m.home.subtitle}
      </p>

      <section
        aria-labelledby="env-heading"
        className="mt-8 border border-line bg-panel p-5 shadow-sm"
      >
        <h2 id="env-heading" className="text-sm font-bold uppercase tracking-wide text-fg-muted">
          {m.home.capabilityHeading}
        </h2>
        <ul className="mt-4 space-y-2">
          {checks.map(({ label, ok }) => (
            <li key={label} className="flex items-center gap-3 text-sm">
              {ok ? (
                <Check className="size-4 text-success" aria-label={m.home.pass} />
              ) : (
                <X className="size-4 text-danger" aria-label={m.home.fail} />
              )}
              <span>{label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-fg-subtle">
          {m.home.hardware(
            cores !== undefined ? String(cores) : m.home.unknown,
            memory !== undefined ? m.home.memoryApprox(memory) : m.home.memoryUnknown,
          )}
        </p>
        <p className="mt-2 text-xs text-fg-subtle">
          {m.home.note}
        </p>
      </section>
    </div>
  )
}