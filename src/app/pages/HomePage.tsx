import { Check, X } from 'lucide-react'

interface CapabilityCheck {
  label: string
  ok: boolean
}

type NavigatorWithMemory = Navigator & { deviceMemory?: number }

export function HomePage() {
  const checks: CapabilityCheck[] = [
    { label: 'Cross-origin isolated (COOP/COEP)', ok: window.crossOriginIsolated === true },
    { label: 'SharedArrayBuffer available', ok: typeof SharedArrayBuffer !== 'undefined' },
    { label: 'WebAssembly available', ok: typeof WebAssembly !== 'undefined' },
    { label: 'Web Workers available', ok: typeof Worker !== 'undefined' },
  ]

  const cores = navigator.hardwareConcurrency
  const memory = (navigator as NavigatorWithMemory).deviceMemory

  return (
    <div className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold">Chess Opening Trainer</h1>
      <p className="mt-2 text-sm text-fg-muted">
        Learn, practice and master chess openings. Phase 1 foundation is in place.
      </p>

      <section
        aria-labelledby="env-heading"
        className="mt-8 border border-line bg-panel p-5 shadow-sm"
      >
        <h2 id="env-heading" className="text-sm font-bold uppercase tracking-wide text-fg-muted">
          Browser capability check
        </h2>
        <ul className="mt-4 space-y-2">
          {checks.map(({ label, ok }) => (
            <li key={label} className="flex items-center gap-3 text-sm">
              {ok ? (
                <Check className="size-4 text-success" aria-label="Pass" />
              ) : (
                <X className="size-4 text-danger" aria-label="Fail" />
              )}
              <span>{label}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-fg-subtle">
          Logical CPU cores: {cores ?? 'unknown'} · Device memory:{' '}
          {memory !== undefined ? `${memory} GB (approx.)` : 'not reported by this browser'}
        </p>
        <p className="mt-2 text-xs text-fg-subtle">
          All four checks must pass for multithreaded Stockfish. This panel is a Phase 1 diagnostic
          and will move to Settings later.
        </p>
      </section>
    </div>
  )
}