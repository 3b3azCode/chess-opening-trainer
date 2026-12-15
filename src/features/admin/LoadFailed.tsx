import { useI18n } from '@/i18n'

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { m } = useI18n()
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm">
      <p>{m.admin.failed}</p>
      <button type="button" onClick={onRetry} className="h-11 rounded-lg border border-line bg-elevated px-4 font-semibold hover:border-fg-subtle/50">{m.admin.retry}</button>
    </div>
  )
}
