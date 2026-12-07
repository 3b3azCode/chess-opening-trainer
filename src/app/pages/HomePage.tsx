import { ArrowRight, Check, X } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { Link } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { useI18n } from '@/i18n'

interface CapabilityCheck {
  label: string
  ok: boolean
}

type NavigatorWithMemory = Navigator & { deviceMemory?: number }

/** Sections that make sense as entry points (Home itself and the not-yet-built ones are left out). */
const START_PATHS = ['/openings', '/learn', '/practice', '/play', '/analysis'] as const

export function HomePage() {
  const { m, dir } = useI18n()
  const checks: CapabilityCheck[] = [
    { label: m.home.checkIsolated, ok: window.crossOriginIsolated === true },
    { label: m.home.checkSab, ok: typeof SharedArrayBuffer !== 'undefined' },
    { label: m.home.checkWasm, ok: typeof WebAssembly !== 'undefined' },
    { label: m.home.checkWorkers, ok: typeof Worker !== 'undefined' },
  ]

  const cores = navigator.hardwareConcurrency
  const memory = (navigator as NavigatorWithMemory).deviceMemory
  const items = NAV_ITEMS.filter((item) => (START_PATHS as readonly string[]).includes(item.path))

  return (
    <div className="mx-auto max-w-5xl space-y-10 p-6 sm:p-10">
      <header className="relative overflow-hidden rounded-xl border border-line  bg-panel p-8 shadow-sm sm:p-10">
        <Logo size={56} className="" />
        <h1 className="mt-5 text-3xl font-bold sm:text-4xl">{m.home.title}</h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-fg-muted">{m.home.subtitle}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/practice" className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-5 text-sm font-bold text-on-accent transition-colors hover:bg-accent-hover">
            <img src="/icons/nav/practice.svg" alt="" className="size-5" /> {m.home.ctaPractice}
          </Link>
          <Link to="/play" className="inline-flex h-11 items-center gap-2 rounded-md border border-line bg-elevated px-5 text-sm font-bold transition-colors hover:border-accent/50">
            <img src="/icons/nav/play.svg" alt="" className="size-5" /> {m.home.ctaPlay}
          </Link>
        </div>
      </header>

      <section aria-labelledby="start-heading">
        <h2 id="start-heading" className="text-sm font-semibold uppercase tracking-wider text-fg-subtle">
          {m.home.startHeading}
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2">
          {items.map(({ path, image, tint }) => {
            const nav = m.nav[path]
            return (
              <li key={path}>
                <Link
                  to={path}
                  className="group flex h-full items-start gap-4 rounded-lg border border-line bg-panel p-5 shadow-sm transition duration-200 hover:border-accent/40 hover:bg-elevated hover:shadow-sm"
                >
                  <span style={{ background: `color-mix(in srgb, ${tint} 14%, transparent)` }} className="grid size-12 shrink-0 place-items-center rounded-md">
                    <img src={image} alt="" draggable={false} className="size-8" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold">{nav?.label}</span>
                    <span className="mt-1 block text-sm leading-snug text-fg-muted">{nav?.description}</span>
                  </span>
                  <ArrowRight
                    className={`mt-1 size-4 shrink-0 text-fg-subtle transition group-hover:text-accent ${
                      dir === 'rtl' ? 'rotate-180 group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'
                    }`}
                    aria-hidden="true"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="env-heading" className="rounded-lg border border-line bg-panel p-5 shadow-sm">
        <h2 id="env-heading" className="text-sm font-semibold uppercase tracking-wider text-fg-subtle">
          {m.home.capabilityHeading}
        </h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {checks.map(({ label, ok }) => (
            <li key={label} className="flex items-center gap-3 rounded-md bg-app/60 px-3 py-2 text-sm">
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
        <p className="mt-1 text-xs text-fg-subtle">{m.home.note}</p>
      </section>
    </div>
  )
}
