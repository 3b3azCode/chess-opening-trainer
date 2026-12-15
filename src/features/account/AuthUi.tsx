import { Check, Circle, CircleAlert, CircleCheck, Eye, EyeOff, Loader2 } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useId, useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'

/** Title, content and footer shared by every account screen; sits directly on the page. */
export function AuthCard({ title, subtitle, children, footer, testId }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; testId?: string }) {
  return (
    <div className="flex flex-1 items-start justify-center px-5 pt-6 pb-10 sm:items-center sm:px-8 lg:pt-0 lg:pb-6">
      <section data-testid={testId} aria-labelledby="auth-title" className="stagger w-full max-w-[26rem]">
        <div className="mb-8">
          <h1 id="auth-title" className="land-display text-[clamp(2.25rem,3.4vw,3rem)]">
            {title}
          </h1>
          {subtitle !== undefined && <p className="mt-3 text-base leading-relaxed text-balance text-fg-muted">{subtitle}</p>}
        </div>
        <div>{children}</div>
        {footer !== undefined && <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-fg-muted">{footer}</div>}
      </section>
    </div>
  )
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  label: string
  hint?: string
  error?: string | null
  trailing?: ReactNode
  floating?: boolean
  /** Shows a check mark once the value is acceptable. */
  valid?: boolean
}

/** `floating` puts the label inside the field (account forms); otherwise it sits above. */
export function Field({ label, hint, error, trailing, floating = false, valid = false, ...input }: FieldProps) {
  const id = useId()
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined
  const end = trailing ?? (valid ? <SmoothIcon icon={Check} className="animate-pop me-3 size-4 text-success" /> : undefined)
  return (
    <div className="flex flex-col gap-1.5">
      {!floating && (
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          placeholder={floating ? ' ' : undefined}
          className={`w-full border text-base text-fg outline-none transition-[border-color,box-shadow,background-color] placeholder:text-fg-subtle focus:border-secondary ${
            floating ? 'auth-input h-14 rounded-2xl bg-panel px-4 pt-5 pb-1 focus:ring-4 focus:ring-secondary/15' : 'h-12 rounded-xl bg-app/60 px-3.5 focus:ring-2 focus:ring-secondary/25'
          } ${error ? 'border-danger' : 'border-line'} ${end === undefined ? '' : 'pe-12'}`}
          {...input}
        />
        {floating && (
          <label htmlFor={id} className="auth-label">
            {label}
          </label>
        )}
        {end !== undefined && <div className="absolute inset-y-0 end-0 flex items-center pe-1">{end}</div>}
      </div>
      {hint !== undefined && !error && (
        <p id={`${id}-hint`} className="text-xs text-fg-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="animate-fade-up text-sm font-medium text-danger">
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
          <SmoothIcon icon={Icon} className="size-4" />
        </button>
      }
    />
  )
}

export function SubmitButton({ busy, children, disabled }: { busy: boolean; children: ReactNode; disabled?: boolean }) {
  const { m } = useI18n()
  return (
    <button data-magnetic
      type="submit"
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      className="land-cta inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-base font-bold text-on-accent transition-[background-color,transform] hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? (
        <>
          <SmoothIcon icon={Loader2} className="size-4 animate-spin" />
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
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${tone === 'error' ? 'auth-shake' : ''} ${styles}`}>
      <SmoothIcon icon={Icon} className={`mt-0.5 size-4 shrink-0 ${tone === 'error' ? 'text-danger' : tone === 'success' ? 'text-success' : 'text-fg-subtle'}`} />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="font-semibold text-secondary underline-offset-4 hover:underline">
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
        <Link to="/" className="inline-flex h-11 w-full items-center justify-center rounded-2xl border border-line bg-panel text-sm font-semibold transition-colors hover:border-secondary/40">
          {m.auth.toHome}
        </Link>
      </AuthCard>
    )
  }
  if (status === 'loading') {
    return (
      <div className="grid min-h-full place-items-center p-10" role="status" aria-label={m.auth.working}>
        <SmoothIcon icon={Loader2} className="size-6 animate-spin text-fg-subtle" />
      </div>
    )
  }
  return <>{children}</>
}

/** Live password checklist: each rule shows whether it is met, for sighted and screen reader users. */
export function PasswordRules({ rules }: { rules: readonly { label: string; met: boolean }[] }) {
  const { m } = useI18n()
  return (
    <ul aria-label={m.auth.passwordRules.label} className="flex flex-wrap gap-x-5 gap-y-1.5 px-1">
      {rules.map(({ label, met }) => {
        const Icon = met ? CircleCheck : Circle
        return (
          <li key={label} className={`flex items-center gap-1.5 text-sm transition-colors ${met ? 'text-success' : 'text-fg-muted'}`}>
            <SmoothIcon key={String(met)} icon={Icon} className={`size-4 shrink-0 ${met ? 'animate-pop' : ''}`} />
            {label}
            <span className="sr-only">: {met ? m.auth.passwordRules.met : m.auth.passwordRules.unmet}</span>
          </li>
        )
      })}
    </ul>
  )
}
