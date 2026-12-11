import { Circle, CircleAlert, CircleCheck, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useId, useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'

/** Centered card used by every auth screen. */
export function AuthCard({ title, subtitle, children, footer, testId }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; testId?: string }) {
  return (
    <div className="flex min-h-full items-start justify-center px-4 py-8 sm:items-center sm:py-12 lg:px-12">
      <section data-testid={testId} aria-labelledby="auth-title" className="auth-card animate-fade-up w-full max-w-[27rem] rounded-[28px] border border-line/80 p-6 sm:p-9">
        <div className="mb-7 flex flex-col items-center gap-4 text-center">
          <Logo size={48} />
          <div>
            <h1 id="auth-title" className="text-[1.75rem] leading-tight font-extrabold tracking-tight">
              {title}
            </h1>
            {subtitle !== undefined && <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{subtitle}</p>}
          </div>
        </div>
        {children}
        {footer !== undefined && <div className="mt-6 border-t border-line pt-5 text-center text-sm text-fg-muted">{footer}</div>}
      </section>
    </div>
  )
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  label: string
  hint?: string
  error?: string | null
  trailing?: ReactNode
}

export function Field({ label, hint, error, trailing, ...input }: FieldProps) {
  const id = useId()
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-12 w-full rounded-xl border bg-app/60 px-3.5 text-base text-fg outline-none transition-colors placeholder:text-fg-subtle focus:border-accent focus:ring-2 focus:ring-accent/25 ${
            error ? 'border-danger' : 'border-line'
          } ${trailing === undefined ? '' : 'pe-11'}`}
          {...input}
        />
        {trailing !== undefined && <div className="absolute inset-y-0 end-0 flex items-center pe-1">{trailing}</div>}
      </div>
      {hint !== undefined && !error && (
        <p id={`${id}-hint`} className="text-xs text-fg-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

export function PasswordField(props: Omit<FieldProps, 'type' | 'trailing'>) {
  const { m } = useI18n()
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye
  return (
    <Field
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? m.auth.hidePassword : m.auth.showPassword}
          aria-pressed={visible}
          className="grid size-10 place-items-center rounded-lg text-fg-subtle transition-colors hover:bg-elevated hover:text-fg"
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      }
    />
  )
}

export function SubmitButton({ busy, children, disabled }: { busy: boolean; children: ReactNode; disabled?: boolean }) {
  const { m } = useI18n()
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      className="land-cta inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-bold text-on-accent transition-[background-color,transform] hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {m.auth.working}
        </>
      ) : (
        children
      )}
    </button>
  )
}

export function Notice({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  const Icon = tone === 'success' ? CircleCheck : CircleAlert
  const styles =
    tone === 'error' ? 'border-danger/40 bg-danger/10 text-fg' : tone === 'success' ? 'border-success/40 bg-success/10 text-fg' : 'border-line bg-elevated/60 text-fg-muted'
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${styles}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${tone === 'error' ? 'text-danger' : tone === 'success' ? 'text-success' : 'text-fg-subtle'}`} aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="font-semibold text-accent underline-offset-4 hover:underline">
      {children}
    </Link>
  )
}

/**
 * Renders the children only when accounts are available: a "not set up" card in guest-only
 * installations and a quiet loader while the session is resolved.
 */
export function CloudGate({ children }: { children: ReactNode }) {
  const { m } = useI18n()
  const status = useAuthStore((state) => state.status)
  if (status === 'disabled') {
    return (
      <AuthCard title={m.auth.disabledTitle} subtitle={m.auth.disabledBody} testId="cloud-disabled">
        <Link to="/" className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-line bg-elevated text-sm font-semibold hover:border-accent/40">
          {m.auth.toHome}
        </Link>
      </AuthCard>
    )
  }
  if (status === 'loading') {
    return (
      <div className="grid min-h-full place-items-center p-10" role="status" aria-label={m.auth.working}>
        <Loader2 className="size-6 animate-spin text-fg-subtle" aria-hidden="true" />
      </div>
    )
  }
  return <>{children}</>
}

/** Live password checklist: each rule shows whether it is met, for sighted and screen reader users. */
export function PasswordRules({ rules }: { rules: readonly { label: string; met: boolean }[] }) {
  const { m } = useI18n()
  return (
    <ul aria-label={m.auth.passwordRules.label} className="-mt-1 flex flex-col gap-1.5">
      {rules.map(({ label, met }) => {
        const Icon = met ? CircleCheck : Circle
        return (
          <li key={label} className={`flex items-center gap-2 text-xs transition-colors ${met ? 'text-success' : 'text-fg-subtle'}`}>
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            {label}
            <span className="sr-only">: {met ? m.auth.passwordRules.met : m.auth.passwordRules.unmet}</span>
          </li>
        )
      })}
    </ul>
  )
}
