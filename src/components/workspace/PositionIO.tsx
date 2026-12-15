import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Upload } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { useI18n } from '@/i18n'
import type { ChessStore } from '@/stores/chess.store'
import { copyText } from '@/utils/clipboard'

type CopyState = 'idle' | 'copied' | 'failed'

interface CopyFieldProps {
  label: string
  value: string
  multiline?: boolean
}

/** Read-only value with a copy button and a manual-copy fallback when the clipboard fails. */
function CopyField({ label, value, multiline = false }: CopyFieldProps) {
  const { m } = useI18n()
  const id = useId()
  const fieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const [state, setState] = useState<CopyState>('idle')

  useEffect(() => {
    if (state !== 'copied') return
    const timer = window.setTimeout(() => setState('idle'), 1500)
    return () => window.clearTimeout(timer)
  }, [state])

  const copy = async (): Promise<void> => {
    const copied = await copyText(value)
    setState(copied ? 'copied' : 'failed')
    if (!copied) fieldRef.current?.select()
  }

  const fieldClass =
    'w-full min-w-0 rounded-sm border border-line bg-sidebar px-2 py-1.5 font-mono text-xs text-fg-muted outline-none focus:border-secondary'

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-xs font-semibold text-fg-muted">
          {label}
        </label>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={m.io.copyAria(label)}
          className="flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs text-fg-subtle hover:bg-elevated hover:text-fg"
        >
          {state === 'copied' ? (
            <SmoothIcon icon={Check} className="size-3.5 text-success" />
          ) : (
            <SmoothIcon icon={Copy} className="size-3.5" />
          )}
          {state === 'copied' ? m.io.copied : m.io.copy}
        </button>
      </div>
      {multiline ? (
        <textarea id={id} ref={fieldRef} readOnly dir="ltr" value={value} rows={4} className={`${fieldClass} resize-none`} />
      ) : (
        <input id={id} ref={fieldRef} readOnly dir="ltr" value={value} className={fieldClass} />
      )}
      {state === 'failed' && (
        <p role="alert" className="text-xs text-warning">
          {m.io.copyFailed}
        </p>
      )}
    </div>
  )
}

interface ImportFieldProps {
  label: string
  placeholder: string
  multiline?: boolean
  /** Returns an error message, or null on success. */
  onImport: (text: string) => string | null
}

function ImportField({ label, placeholder, multiline = false, onImport }: ImportFieldProps) {
  const { m } = useI18n()
  const id = useId()
  const errorId = useId()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (): void => {
    const message = onImport(text)
    setError(message)
    if (message === null) setText('')
  }

  const fieldClass =
    'w-full min-w-0 rounded-sm border bg-sidebar px-2 py-1.5 font-mono text-xs text-fg outline-none focus:border-secondary'
  const common = {
    id,
    value: text,
    placeholder,
    spellCheck: false,
    dir: 'ltr',
    'aria-invalid': error !== null,
    'aria-describedby': error !== null ? errorId : undefined,
    className: `${fieldClass} ${error !== null ? 'border-danger' : 'border-line'}`,
  }

  return (
    <form
      className="space-y-1"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <label htmlFor={id} className="text-xs font-semibold text-fg-muted">
        {label}
      </label>
      <div className={`flex gap-1.5 ${multiline ? 'flex-col' : ''}`}>
        {multiline ? (
          <textarea
            {...common}
            rows={4}
            onChange={(event) => setText(event.target.value)}
            className={`${common.className} resize-none`}
          />
        ) : (
          <input {...common} onChange={(event) => setText(event.target.value)} />
        )}
        <button
          type="submit"
          disabled={text.trim().length === 0}
          className="flex shrink-0 items-center justify-center gap-1 rounded-sm bg-secondary px-3 py-1.5 text-xs font-semibold text-on-secondary hover:bg-secondary-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-secondary"
        >
          <SmoothIcon icon={Upload} className="size-3.5" />
          {m.io.load}
        </button>
      </div>
      {error !== null && (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </form>
  )
}

interface PositionIOProps {
  store: StoreApi<ChessStore>
}

/**
 * FEN / PGN import and export. Exported FEN is the DISPLAYED position;
 * exported PGN is the whole live game. Invalid input never changes the game.
 */
export function PositionIO({ store }: PositionIOProps) {
  const { m } = useI18n()
  const [open, setOpen] = useState(false)
  const contentId = useId()
  const { fen, moves, headers } = useStore(
    store,
    useShallow((state) => ({
      fen: state.snapshot.fen,
      moves: state.snapshot.moves,
      headers: state.snapshot.headers,
    })),
  )
  // PGN covers the live timeline (moves + headers), not the cursor; only built while open.
  const pgn = useMemo(
    () => (open ? store.getState().exportPgn() : ''),
    // moves / headers are the inputs exportPgn reads from the service.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, moves, headers, store],
  )

  const importWith = (load: (text: string) => boolean) => (text: string): string | null => {
    if (load(text)) return null
    const error = store.getState().lastError
    const message = error === null ? m.io.loadFailed : (m.errors?.[error.code] ?? error.message)
    store.getState().clearError()
    return message
  }

  return (
    <section className="border-t border-line">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={contentId}
        className="flex w-full items-center justify-between px-4 py-2.5 text-sm font-semibold text-fg-muted hover:text-fg"
      >
        {m.io.toggle}
        <SmoothIcon icon={ChevronDown} className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={contentId} className="space-y-3 px-4 pb-4">
          <CopyField label={m.io.fenShown} value={fen} />
          <CopyField label={m.io.pgnWhole} value={pgn} multiline />
          <ImportField
            label={m.io.loadFen}
            placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
            onImport={importWith((text) => store.getState().loadFen(text))}
          />
          <ImportField
            label={m.io.loadPgn}
            placeholder={'1. e4 e5 2. Nf3 Nc6 3. Bc4 *'}
            multiline
            onImport={importWith((text) => store.getState().loadPgn(text))}
          />
        </div>
      )}
    </section>
  )
}
