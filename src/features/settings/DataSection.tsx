/** Progress backup, restore and reset (Phase 8.3). */
import { Download, Trash2, Upload } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useI18n } from '@/i18n'
import { MAX_PROGRESS_FILE_BYTES, mergeProgressFile, parseProgressFile, progressFileName, progressFileText } from '@/storage/progress-file'
import { useAuthStore } from '@/stores/auth.store'
import { useProgressStore } from '@/stores/progress.store'
import { resetProgress } from '@/stores/sync.store'
import { SettingsSection } from './controls'

const BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold transition-colors hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-60'

interface Message {
  readonly tone: 'success' | 'error'
  readonly text: string
}

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function DataSection() {
  const { m } = useI18n()
  const t = m.settings.data
  const progress = useProgressStore((state) => state.progress)
  const signedIn = useAuthStore((state) => state.status === 'signed-in')
  const [message, setMessage] = useState<Message | null>(null)
  const [step, setStep] = useState<'idle' | 'confirm' | 'deleting'>('idle')
  const picker = useRef<HTMLInputElement>(null)
  const resetButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const importButton = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  const sessions = progress.sessions.length
  const positions = Object.keys(progress.cards).length
  const empty = sessions + positions + Object.keys(progress.lines).length + Object.keys(progress.learned).length === 0

  useEffect(() => {
    if (step === 'confirm') cancelButton.current?.focus()
    // Closed again: keep the keyboard focus in the section (Delete may be disabled now).
    else if (step === 'idle' && wasOpen.current) (resetButton.current?.disabled === true ? importButton : resetButton).current?.focus()
    wasOpen.current = step !== 'idle'
  }, [step])

  const exportFile = (): void => {
    const now = Date.now()
    download(progressFileName(now), progressFileText(progress, now))
    setMessage({ tone: 'success', text: t.exported(progressFileName(now)) })
  }

  const importFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.target
    const file = input.files?.[0]
    if (file === undefined) return
    setMessage(null)
    let text: string
    try {
      text = file.size > MAX_PROGRESS_FILE_BYTES ? '' : await file.text()
    } catch {
      setMessage({ tone: 'error', text: t.errors.unreadable })
      return
    } finally {
      input.value = '' // The same file can be picked again.
    }
    if (file.size > MAX_PROGRESS_FILE_BYTES) {
      setMessage({ tone: 'error', text: t.errors['too-large'] })
      return
    }
    const parsed = parseProgressFile(text)
    if (!parsed.ok) {
      setMessage({ tone: 'error', text: t.errors[parsed.error] })
      return
    }
    const store = useProgressStore.getState()
    const merged = mergeProgressFile(store.progress, parsed.progress)
    if (!store.importProgress(merged.progress)) {
      setMessage({ tone: 'error', text: t.errors.storage })
      return
    }
    const result = merged.progress === store.progress ? t.importedNothing : t.imported(merged.sessionsAdded, merged.positionsUpdated)
    setMessage({ tone: 'success', text: parsed.skipped === 0 ? result : `${result} ${t.skipped(parsed.skipped)}` })
  }

  const reset = async (): Promise<void> => {
    setStep('deleting')
    setMessage(null)
    const result = await resetProgress()
    setStep('idle')
    setMessage(result.ok ? { tone: 'success', text: t.resetDone } : { tone: 'error', text: `${t.resetFailed} ${m.auth.errors[result.error]}` })
  }

  return (
    <SettingsSection title={t.title} hint={t.hint}>
      <p className="text-sm" data-testid="progress-size">
        {empty ? t.none : t.size(sessions, positions)}
      </p>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={exportFile} disabled={empty} className={BUTTON}>
            <SmoothIcon icon={Download} className="size-4" />
            {t.export}
          </button>
          <button ref={importButton} type="button" onClick={() => picker.current?.click()} className={BUTTON}>
            <SmoothIcon icon={Upload} className="size-4" />
            {t.import}
          </button>
          <input ref={picker} type="file" accept=".json,application/json" onChange={(event) => void importFile(event)} className="hidden" aria-label={t.import} tabIndex={-1} />
        </div>
        <p className="text-sm text-fg-muted">{t.importHint}</p>
      </div>

      {step === 'idle' ? (
        <button ref={resetButton} type="button" onClick={() => { setMessage(null); setStep('confirm') }} disabled={empty && !signedIn} className={`${BUTTON} self-start text-danger`}>
          <SmoothIcon icon={Trash2} className="size-4" />
          {t.reset}
        </button>
      ) : (
        <div role="group" aria-label={t.confirmTitle} className="rounded-xl border border-danger/50 bg-danger/10 p-4" onKeyDown={(event) => { if (event.key === 'Escape' && step === 'confirm') setStep('idle') }}>
          <p className="font-bold">{t.confirmTitle}</p>
          <p className="mt-1 text-sm">{signedIn ? t.confirmAccount : t.confirmDevice}</p>
          <p className="mt-1 text-sm text-fg-muted">{t.confirmKept}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button ref={cancelButton} type="button" onClick={() => setStep('idle')} disabled={step === 'deleting'} className={BUTTON}>
              {t.cancel}
            </button>
            <button type="button" onClick={() => void reset()} disabled={step === 'deleting'} className="inline-flex min-h-11 items-center rounded-lg bg-[#b3261e] px-4 text-sm font-bold text-white transition-colors hover:bg-[#8f1d17] disabled:opacity-60">
              {step === 'deleting' ? t.deleting : t.confirm}
            </button>
          </div>
        </div>
      )}
      <p role="status" className={`text-sm font-semibold empty:hidden ${message?.tone === 'error' ? 'text-danger' : 'text-success'}`}>
        {message?.text}
      </p>
    </SettingsSection>
  )
}
