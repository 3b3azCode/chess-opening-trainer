/**
 * Sign in, sign up, forgotten password, new password (from the recovery link) and the email
 * confirmation landing page. Every form validates locally first, never reveals whether an email
 * has an account, and shows server problems as translated messages only.
 */
import { MailCheck } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { PASSWORD_MIN, isEmail, safeNextPath } from '@/cloud/auth.port'
import type { AuthErrorCode } from '@/cloud/auth.port'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth.store'
import { AuthCard, CloudGate, Field, Notice, PasswordField, PasswordRules, SubmitButton, TextLink } from './AuthUi'
import { useAuthProgress } from './auth-progress'
import { useCooldown } from './useCooldown'

const RESEND_SECONDS = 60

function GuestLink() {
  const { m } = useI18n()
  return (
    <Link to="/" className="font-semibold text-fg-muted underline-offset-4 transition-colors hover:text-fg hover:underline">
      {m.auth.continueGuest}
    </Link>
  )
}

function ResendButton({ email }: { email: string }) {
  const { m } = useI18n()
  const resend = useAuthStore((state) => state.resendConfirmation)
  const [left, startCooldown] = useCooldown(RESEND_SECONDS)
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | AuthErrorCode>('idle')
  const onClick = async (): Promise<void> => {
    setState('busy')
    const result = await resend(email)
    setState(result.ok ? 'sent' : result.error)
    if (result.ok) startCooldown()
  }
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => void onClick()}
        disabled={state === 'busy' || left > 0}
        className="inline-flex h-12 items-center justify-center rounded-2xl border border-line bg-panel px-4 text-sm font-semibold transition-colors hover:border-secondary/40 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {left > 0 ? m.auth.resendIn(left) : m.auth.resend}
      </button>
      {state === 'sent' && <Notice tone="success">{m.auth.resent}</Notice>}
      {state !== 'idle' && state !== 'busy' && state !== 'sent' && <Notice tone="error">{m.auth.errors[state]}</Notice>}
    </div>
  )
}

// ------------------------------------------------------------------------------------------------

export function LoginPage() {
  return (
    <CloudGate>
      <LoginForm />
    </CloudGate>
  )
}

function LoginForm() {
  const { m } = useI18n()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNextPath(params.get('next'))
  const status = useAuthStore((state) => state.status)
  const signIn = useAuthStore((state) => state.signIn)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthErrorCode | null>(null)
  const [invalid, setInvalid] = useState<{ email?: string; password?: string }>({})
  useAuthProgress([isEmail(email), password !== ''])

  if (status === 'signed-in' && !busy) return <Navigate to={next} replace />

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const problems = { email: isEmail(email) ? undefined : m.auth.validation.email, password: password === '' ? m.auth.validation.password(1) : undefined }
    setInvalid(problems)
    if (problems.email !== undefined || problems.password !== undefined) return
    setBusy(true)
    setError(null)
    const result = await signIn(email, password)
    setBusy(false)
    if (result.ok) navigate(next, { replace: true })
    else setError(result.error)
  }

  return (
    <AuthCard
      testId="login"
      title={m.auth.loginTitle}
      subtitle={m.auth.loginSubtitle}
      footer={
        <>
          <span>
            {m.auth.noAccount} <TextLink to={`/signup${next === '/' ? '' : `?next=${encodeURIComponent(next)}`}`}>{m.auth.signUp}</TextLink>
          </span>
          <GuestLink />
        </>
      }
    >
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-4">
        <Field floating label={m.auth.email} type="email" autoComplete="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} valid={isEmail(email)} error={invalid.email} autoFocus />
        <PasswordField floating label={m.auth.password} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} error={invalid.password} />
        <div className="text-end text-sm">
          <TextLink to="/forgot-password">{m.auth.forgot}</TextLink>
        </div>
        {error === 'email-not-confirmed' ? (
          <Notice tone="info">
            <p className="mb-2">{m.auth.notConfirmed}</p>
            <ResendButton email={email} />
          </Notice>
        ) : (
          error !== null && <Notice tone="error">{m.auth.errors[error]}</Notice>
        )}
        <SubmitButton busy={busy}>{m.auth.signIn}</SubmitButton>
      </form>
    </AuthCard>
  )
}

// ------------------------------------------------------------------------------------------------

export function SignupPage() {
  return (
    <CloudGate>
      <SignupForm />
    </CloudGate>
  )
}

function SignupForm() {
  const { m } = useI18n()
  const status = useAuthStore((state) => state.status)
  const signUp = useAuthStore((state) => state.signUp)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthErrorCode | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [invalid, setInvalid] = useState<{ email?: string; password?: string; confirm?: string }>({})
  useAuthProgress([isEmail(email), password.length >= PASSWORD_MIN, password !== '' && confirm === password])

  if (status === 'signed-in' && sentTo === null && !busy) return <Navigate to="/account" replace />

  if (sentTo !== null) {
    return (
      <AuthCard testId="check-email" title={m.auth.checkEmailTitle} footer={<TextLink to="/login">{m.auth.backToSignIn}</TextLink>}>
        <div className="flex flex-col items-start gap-5">
          <span className="grid animate-pop size-16 place-items-center rounded-[20px] bg-secondary/15 text-secondary">
            <SmoothIcon icon={MailCheck} className="size-8" />
          </span>
          <p className="text-base leading-relaxed text-fg-muted">
            {m.auth.checkEmailBody(sentTo)}
          </p>
          <div className="w-full">
            <ResendButton email={sentTo} />
          </div>
        </div>
      </AuthCard>
    )
  }

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const problems = {
      email: isEmail(email) ? undefined : m.auth.validation.email,
      password: password.length >= PASSWORD_MIN ? undefined : m.auth.validation.password(PASSWORD_MIN),
      confirm: confirm === password ? undefined : m.auth.validation.mismatch,
    }
    setInvalid(problems)
    if (Object.values(problems).some((value) => value !== undefined)) return
    setBusy(true)
    setError(null)
    const result = await signUp(email, password, displayName)
    setBusy(false)
    if (!result.ok) setError(result.error)
    else if (result.value.needsConfirmation) setSentTo(email.trim())
  }

  return (
    <AuthCard
      testId="signup"
      title={m.auth.signupTitle}
      subtitle={m.auth.signupSubtitle}
      footer={
        <>
          <span>
            {m.auth.haveAccount} <TextLink to="/login">{m.auth.signIn}</TextLink>
          </span>
          <GuestLink />
        </>
      }
    >
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-3.5">
        <Field floating label={`${m.auth.displayName} (${m.auth.optional})`} autoComplete="nickname" maxLength={40} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        <Field floating label={m.auth.email} type="email" autoComplete="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} valid={isEmail(email)} error={invalid.email} />
        <PasswordField
          floating
          label={m.auth.password}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={invalid.password}
        />
        <PasswordField floating label={m.auth.confirmPassword} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} error={invalid.confirm} />
        <PasswordRules
          rules={[
            { label: m.auth.passwordRules.length(PASSWORD_MIN), met: password.length >= PASSWORD_MIN },
            { label: m.auth.passwordRules.match, met: password !== '' && confirm === password },
          ]}
        />
        {error !== null && <Notice tone="error">{m.auth.errors[error]}</Notice>}
        <SubmitButton busy={busy}>{m.auth.signUp}</SubmitButton>
        <p className="text-xs leading-relaxed text-fg-muted" data-testid="usage-note">{m.auth.usageNote}</p>
      </form>
    </AuthCard>
  )
}

// ------------------------------------------------------------------------------------------------

export function ForgotPasswordPage() {
  return (
    <CloudGate>
      <ForgotForm />
    </CloudGate>
  )
}

function ForgotForm() {
  const { m } = useI18n()
  const sendPasswordReset = useAuthStore((state) => state.sendPasswordReset)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [invalid, setInvalid] = useState<string | null>(null)
  const [error, setError] = useState<AuthErrorCode | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  useAuthProgress([isEmail(email)])

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (!isEmail(email)) {
      setInvalid(m.auth.validation.email)
      return
    }
    setInvalid(null)
    setBusy(true)
    setError(null)
    const result = await sendPasswordReset(email)
    setBusy(false)
    if (result.ok) setSentTo(email.trim())
    else setError(result.error)
  }

  return (
    <AuthCard testId="forgot" title={m.auth.forgotTitle} subtitle={sentTo === null ? m.auth.forgotSubtitle : undefined} footer={<TextLink to="/login">{m.auth.backToSignIn}</TextLink>}>
      {sentTo !== null ? (
        <Notice tone="success">{m.auth.forgotSent(sentTo)}</Notice>
      ) : (
        <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-4">
          <Field floating label={m.auth.email} type="email" autoComplete="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} valid={isEmail(email)} error={invalid} autoFocus />
          {error !== null && <Notice tone="error">{m.auth.errors[error]}</Notice>}
          <SubmitButton busy={busy}>{m.auth.sendLink}</SubmitButton>
        </form>
      )}
    </AuthCard>
  )
}

// ------------------------------------------------------------------------------------------------

export function ResetPasswordPage() {
  return (
    <CloudGate>
      <ResetForm />
    </CloudGate>
  )
}

/** Reached from the recovery email: the link signs the browser in, then a new password is set. */
function ResetForm() {
  const { m } = useI18n()
  const navigate = useNavigate()
  const status = useAuthStore((state) => state.status)
  const updatePassword = useAuthStore((state) => state.updatePassword)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthErrorCode | null>(null)
  const [invalid, setInvalid] = useState<{ password?: string; confirm?: string }>({})
  useAuthProgress([password.length >= PASSWORD_MIN, password !== '' && confirm === password])

  if (status !== 'signed-in') {
    return (
      <AuthCard testId="reset-invalid" title={m.auth.resetTitle} footer={<TextLink to="/forgot-password">{m.auth.sendLink}</TextLink>}>
        <Notice tone="error">{m.auth.resetInvalid}</Notice>
      </AuthCard>
    )
  }

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    const problems = {
      password: password.length >= PASSWORD_MIN ? undefined : m.auth.validation.password(PASSWORD_MIN),
      confirm: confirm === password ? undefined : m.auth.validation.mismatch,
    }
    setInvalid(problems)
    if (problems.password !== undefined || problems.confirm !== undefined) return
    setBusy(true)
    setError(null)
    const result = await updatePassword(password)
    setBusy(false)
    if (result.ok) navigate('/account', { replace: true, state: { notice: 'password-reset' } })
    else setError(result.error)
  }

  return (
    <AuthCard testId="reset" title={m.auth.resetTitle} subtitle={m.auth.resetSubtitle}>
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-4">
        <PasswordField floating label={m.auth.newPassword} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} hint={m.auth.passwordHint(PASSWORD_MIN)} error={invalid.password} autoFocus />
        <PasswordField floating label={m.auth.confirmPassword} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} error={invalid.confirm} />
        {error !== null && <Notice tone="error">{m.auth.errors[error]}</Notice>}
        <SubmitButton busy={busy}>{m.auth.resetSave}</SubmitButton>
      </form>
    </AuthCard>
  )
}

// ------------------------------------------------------------------------------------------------

export function AuthCallbackPage() {
  return (
    <CloudGate>
      <Callback />
    </CloudGate>
  )
}

/**
 * Landing page of the confirmation link. The Supabase client exchanges the one-time code in the
 * URL while starting; by the time this renders the session is either there or not.
 */
function Callback() {
  const { m } = useI18n()
  const [params] = useSearchParams()
  const status = useAuthStore((state) => state.status)
  const failed = params.has('error') || params.has('error_code') || status !== 'signed-in'
  return (
    <AuthCard testId="auth-callback" title={failed ? m.auth.checkEmailTitle : m.auth.callbackDone}>
      {failed ? (
        <div className="flex flex-col gap-4">
          <Notice tone="error">{m.auth.callbackFailed}</Notice>
          <Link to="/login" className="inline-flex h-14 items-center justify-center rounded-2xl bg-accent text-base font-bold text-on-accent hover:bg-accent-hover">
            {m.auth.signIn}
          </Link>
        </div>
      ) : (
        <Link to="/" className="play-start inline-flex h-14 w-full items-center justify-center rounded-2xl bg-accent text-base font-bold text-on-accent hover:bg-accent-hover">
          {m.auth.continue}
        </Link>
      )}
    </AuthCard>
  )
}
