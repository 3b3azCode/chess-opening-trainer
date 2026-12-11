/**
 * Asks a signed-in user whether this browser's guest progress should be imported into the
 * account. Shown once per account and local data (see migration.store); never imports by itself.
 */
import { CloudUpload, Loader2, ShieldCheck } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useI18n } from '@/i18n'
import { cloudData, useAuthStore } from '@/stores/auth.store'
import { useMigrationStore } from '@/stores/migration.store'
import { Notice } from './AuthUi'

/** Re-evaluates the offer whenever the signed-in account changes. Mounted once in AppLayout. */
export function MigrationPrompt() {
  const userId = useAuthStore((state) => (state.status === 'signed-in' ? (state.user?.id ?? null) : null))
  const evaluate = useMigrationStore((state) => state.evaluate)
  useEffect(() => {
    evaluate(userId)
  }, [userId, evaluate])
  const open = useMigrationStore((state) => state.dialogOpen)
  return open ? <MigrationDialog /> : null
}

const BUTTON = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60'

function MigrationDialog() {
  const { m } = useI18n()
  const t = m.auth.migration
  const email = useAuthStore((state) => state.user?.email ?? '')
  const { phase, local, guestGames, report, error, run, decline, dismiss } = useMigrationStore()
  const primary = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    primary.current?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && useMigrationStore.getState().phase !== 'running') useMigrationStore.getState().dismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  const start = (): void => {
    const data = cloudData()
    if (data !== null) void run(data)
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-labelledby="migration-title" data-testid="migration-dialog" className="animate-fade-up w-full max-w-md rounded-2xl border border-line bg-panel p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
            <CloudUpload className="size-5" aria-hidden="true" />
          </span>
          <h2 id="migration-title" className="text-lg font-extrabold leading-snug">
            {phase === 'done' ? t.doneTitle : t.title}
          </h2>
        </div>

        {phase === 'done' && report !== null ? (
          <div className="mt-4 flex flex-col gap-4">
            <Notice tone="success">
              {t.doneBody(report.sessions, report.positions, report.lines)}
              {report.games > 0 && ` ${t.gamesDone(report.games)}`}
            </Notice>
            <button ref={primary} type="button" onClick={dismiss} className={`${BUTTON} bg-accent text-on-accent hover:bg-accent-hover`}>
              {t.close}
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-fg-muted">
              {t.body(email)}
            </p>
            {local !== null && (
              <ul className="flex flex-col gap-1 rounded-lg bg-elevated/60 px-4 py-3 text-sm font-semibold" data-testid="migration-summary">
                {local.sessions > 0 && <li>{t.sessions(local.sessions)}</li>}
                {local.positions > 0 && <li>{t.positions(local.positions)}</li>}
                {local.lines > 0 && <li>{t.lines(local.lines)}</li>}
                {guestGames > 0 && <li>{t.games(guestGames)}</li>}
              </ul>
            )}
            <p className="flex items-start gap-2 text-xs leading-relaxed text-fg-subtle">
              <ShieldCheck className="mt-px size-4 shrink-0 text-success" aria-hidden="true" />
              <span>
                {t.safety} {t.settingsNote}
              </span>
            </p>
            {phase === 'error' && error !== null && (
              <Notice tone="error">
                {t.failed} {m.auth.errors[error]}
              </Notice>
            )}
            <div className="flex flex-col gap-2">
              <button ref={primary} type="button" onClick={start} disabled={phase === 'running'} aria-busy={phase === 'running' || undefined} className={`${BUTTON} bg-accent text-on-accent hover:bg-accent-hover`}>
                {phase === 'running' ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t.running}
                  </>
                ) : phase === 'error' ? (
                  t.retry
                ) : (
                  t.import
                )}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={dismiss} disabled={phase === 'running'} className={`${BUTTON} border border-line bg-elevated hover:border-accent/40`}>
                  {t.notNow}
                </button>
                <button type="button" onClick={decline} disabled={phase === 'running'} className={`${BUTTON} text-fg-muted hover:bg-elevated hover:text-fg`}>
                  {t.keepSeparate}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
