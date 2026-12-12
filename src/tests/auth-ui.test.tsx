/** Accounts (Phase 7.5.2): sign up, email confirmation, sign in, recovery, profile, sign out, entry points. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { isEmail, normalizeDisplayName, safeNextPath } from '@/cloud/auth.port'
import { setCloudPortsForTests } from '@/cloud/cloud.runtime'
import { mapAuthError } from '@/cloud/supabase.adapters'
import { useLocaleStore } from '@/i18n'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'
import { resetAuthForTests, useAuthStore } from '@/stores/auth.store'
import { FakeCloud } from './helpers/cloud'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

const a = en.auth

function Where() {
  const location = useLocation()
  return <output data-testid="where">{location.pathname + location.search}</output>
}

async function renderAt(path: string) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Where />
    </MemoryRouter>,
  )
  await act(async () => {
    await useAuthStore.getState().start()
  })
  return view
}

const where = () => screen.getByTestId('where').textContent
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

let cloud: FakeCloud

beforeEach(() => {
  localStorage.clear()
  useLocaleStore.setState({ locale: 'en' })
  cloud = new FakeCloud()
  setCloudPortsForTests(cloud.ports())
  resetAuthForTests()
})

afterEach(() => {
  setCloudPortsForTests(null)
  resetAuthForTests()
  useLocaleStore.setState({ locale: 'en' })
})

describe('validation helpers', () => {
  it('accept real emails, normalize names and block open redirects', () => {
    expect(isEmail('player@example.com')).toBe(true)
    expect(isEmail('player@example')).toBe(false)
    expect(normalizeDisplayName('  Magnus   C  ')).toBe('Magnus C')
    expect(normalizeDisplayName('   ')).toBeNull()
    expect(safeNextPath('/progress')).toBe('/progress')
    for (const bad of [null, 'https://evil.test', '//evil.test', '/\\evil.test', '/login', '/auth/callback']) expect(safeNextPath(bad)).toBe('/')
  })

  it('maps Supabase errors by code, never by message text', () => {
    const authError = (code: string, status = 400) => Object.assign(new Error('raw server text'), { __isAuthError: true, name: 'AuthApiError', code, status })
    expect(mapAuthError(authError('invalid_credentials'))).toBe('invalid-credentials')
    expect(mapAuthError(authError('over_email_send_rate_limit', 429))).toBe('rate-limited')
    expect(mapAuthError(authError('something_new', 429))).toBe('rate-limited')
    expect(mapAuthError(authError('something_new'))).toBe('unknown')
    expect(mapAuthError(new TypeError('Failed to fetch'))).toBe('network')
  })
})

describe('guest-only installation', () => {
  it('hides every account entry point and explains the pages', async () => {
    setCloudPortsForTests(null)
    resetAuthForTests()
    await renderAt('/')
    expect(screen.queryByTestId('home-account')).not.toBeInTheDocument()
    expect(screen.queryByTestId('sidebar-account')).not.toBeInTheDocument()
    expect(screen.queryByTestId('mobile-account')).not.toBeInTheDocument()
    expect(useAuthStore.getState().status).toBe('disabled')
  })

  it('shows "not set up" on the login page', async () => {
    setCloudPortsForTests(null)
    resetAuthForTests()
    await renderAt('/login')
    expect(screen.getByTestId('cloud-disabled')).toHaveTextContent(a.disabledTitle)
  })
})

describe('sign up and confirmation', () => {
  it('validates the form before calling the server', async () => {
    await renderAt('/signup')
    type(a.email, 'not-an-email')
    type(a.password, 'short')
    type(a.confirmPassword, 'different')
    submit(a.signUp)
    expect(await screen.findByText(a.validation.email)).toBeInTheDocument()
    expect(screen.getByText(a.validation.password(8))).toBeInTheDocument()
    expect(screen.getByText(a.validation.mismatch)).toBeInTheDocument()
    expect(cloud.accounts.size).toBe(0)
  })

  it('creates the account, asks to confirm the email and signs in from the link', async () => {
    await renderAt('/signup')
    type(`${a.displayName} (${a.optional})`, '  Mo  ')
    type(a.email, 'mo@example.test')
    type(a.password, 'correct horse')
    type(a.confirmPassword, 'correct horse')
    submit(a.signUp)
    expect(await screen.findByTestId('check-email')).toHaveTextContent('mo@example.test')
    expect(cloud.emails).toEqual([{ kind: 'confirm', to: 'mo@example.test', redirectTo: `${window.location.origin}/auth/callback` }])
    expect(cloud.accounts.get('mo@example.test')!.profile.displayName).toBe('Mo')

    // Resend, then the cooldown blocks a second resend.
    fireEvent.click(screen.getByRole('button', { name: a.resend }))
    expect(await screen.findByText(a.resent)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: a.resendIn(60) })).toBeDisabled()
    expect(cloud.emails).toHaveLength(2)

    act(() => cloud.openConfirmationLink('mo@example.test'))
    expect(useAuthStore.getState()).toMatchObject({ status: 'signed-in', user: { email: 'mo@example.test', emailConfirmed: true } })
  })

  it('gives an existing address the same answer and sends nothing (no enumeration)', async () => {
    cloud.addAccount('taken@example.test', 'password-1')
    await renderAt('/signup')
    type(a.email, 'taken@example.test')
    type(a.password, 'another-pass')
    type(a.confirmPassword, 'another-pass')
    submit(a.signUp)
    expect(await screen.findByTestId('check-email')).toBeInTheDocument()
    expect(cloud.emails).toHaveLength(0)
  })

  it('confirms on the callback page once the session exists, and fails without one', async () => {
    cloud.addAccount('cb@example.test', 'password-1', { confirmed: false })
    cloud.openConfirmationLink('cb@example.test')
    const view = await renderAt('/auth/callback?code=abc')
    expect(screen.getByTestId('auth-callback')).toHaveTextContent(a.callbackDone)
    view.unmount()

    cloud.current = null
    resetAuthForTests()
    await renderAt('/auth/callback?error=access_denied&error_code=otp_expired')
    expect(screen.getByTestId('auth-callback')).toHaveTextContent(a.callbackFailed)
  })
})

describe('sign in', () => {
  it('signs in, returns to the requested page and shows the account everywhere', async () => {
    cloud.addAccount('ana@example.test', 'password-1', { displayName: 'Ana' })
    await renderAt('/login?next=%2Fprogress')
    // The account forms have their own shell: no app sidebar before signing in.
    expect(screen.queryByTestId('sidebar-account')).toBeNull()
    type(a.email, 'ana@example.test')
    type(a.password, 'password-1')
    submit(a.signIn)
    await waitFor(() => expect(where()).toBe('/progress'))
    await waitFor(() => expect(screen.getByTestId('sidebar-account')).toHaveAccessibleName(`${a.account}: Ana`))
    expect(screen.getByTestId('mobile-account')).toHaveAccessibleName(`${a.account}: Ana`)
  })

  it('reports wrong credentials without saying which part was wrong', async () => {
    cloud.addAccount('ana@example.test', 'password-1')
    await renderAt('/login')
    type(a.email, 'ana@example.test')
    type(a.password, 'wrong-pass')
    submit(a.signIn)
    expect(await screen.findByRole('alert')).toHaveTextContent(a.errors['invalid-credentials'])
    expect(useAuthStore.getState().status).toBe('guest')
  })

  it('offers to resend the confirmation for an unconfirmed address', async () => {
    cloud.addAccount('new@example.test', 'password-1', { confirmed: false })
    await renderAt('/login')
    type(a.email, 'new@example.test')
    type(a.password, 'password-1')
    submit(a.signIn)
    expect(await screen.findByText(a.notConfirmed)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: a.resend }))
    await waitFor(() => expect(cloud.emails.map((mail) => mail.kind)).toEqual(['confirm']))
  })

  it('shows network problems as a translated message', async () => {
    cloud.failNext.signIn = 'network'
    await renderAt('/login')
    type(a.email, 'ana@example.test')
    type(a.password, 'password-1')
    submit(a.signIn)
    expect(await screen.findByRole('alert')).toHaveTextContent(a.errors.network)
  })

  it('keeps guests free to leave', async () => {
    await renderAt('/login')
    fireEvent.click(screen.getByRole('link', { name: a.continueGuest }))
    expect(where()).toBe('/')
  })
})

describe('password recovery', () => {
  it('sends the same neutral answer for unknown and known addresses', async () => {
    cloud.addAccount('ana@example.test', 'password-1')
    await renderAt('/forgot-password')
    type(a.email, 'nobody@example.test')
    submit(a.sendLink)
    expect(await screen.findByText(a.forgotSent('nobody@example.test'))).toBeInTheDocument()
    expect(cloud.emails).toHaveLength(0)
  })

  it('sets a new password from the recovery link', async () => {
    cloud.addAccount('ana@example.test', 'password-1')
    await renderAt('/reset-password')
    expect(screen.getByTestId('reset-invalid')).toHaveTextContent(a.resetInvalid)
    act(() => cloud.openRecoveryLink('ana@example.test'))
    expect(useAuthStore.getState().recovery).toBe(true)
    type(a.newPassword, 'password-2')
    type(a.confirmPassword, 'password-2')
    submit(a.resetSave)
    await waitFor(() => expect(where()).toBe('/account'))
    expect(screen.getByText(a.resetDone)).toBeInTheDocument()
    expect(cloud.accounts.get('ana@example.test')!.password).toBe('password-2')
    expect(useAuthStore.getState().recovery).toBe(false)
  })
})

describe('account page', () => {
  const signIn = async (email = 'ana@example.test') => {
    await act(async () => {
      await useAuthStore.getState().signIn(email, 'password-1')
    })
  }

  it('sends guests to sign in first', async () => {
    await renderAt('/account')
    expect(where()).toBe('/login?next=%2Faccount')
  })

  it('edits the display name and chess usernames, with validation', async () => {
    cloud.addAccount('ana@example.test', 'password-1', { displayName: 'Ana' })
    await renderAt('/account')
    await signIn()
    expect(await screen.findByTestId('account')).toHaveTextContent('ana@example.test')
    expect(screen.getByText(a.profile.verified)).toBeInTheDocument()

    const nameForm = screen.getByTestId('display-name-form')
    await waitFor(() => expect(within(nameForm).getByLabelText(a.displayName)).toHaveValue('Ana'))
    fireEvent.change(within(nameForm).getByLabelText(a.displayName), { target: { value: 'Ana Q' } })
    fireEvent.click(within(nameForm).getByRole('button', { name: a.profile.save }))
    expect(await within(nameForm).findByText(a.profile.saved)).toBeInTheDocument()
    expect(cloud.accounts.get('ana@example.test')!.profile.displayName).toBe('Ana Q')

    const lichess = screen.getByTestId('chess-lichess')
    fireEvent.change(within(lichess).getByLabelText(a.profile.lichess), { target: { value: 'bad name!' } })
    fireEvent.click(within(lichess).getByRole('button', { name: a.profile.save }))
    expect(await within(lichess).findByText(a.validation.username)).toBeInTheDocument()
    fireEvent.change(within(lichess).getByLabelText(a.profile.lichess), { target: { value: 'ana_q' } })
    fireEvent.click(within(lichess).getByRole('button', { name: a.profile.save }))
    await waitFor(() => expect(cloud.accounts.get('ana@example.test')!.chess.lichess).toBe('ana_q'))
    fireEvent.click(await within(lichess).findByRole('button', { name: a.profile.remove }))
    await waitFor(() => expect(cloud.accounts.get('ana@example.test')!.chess.lichess).toBeUndefined())
  })

  it('changes the password and reports a same-password refusal', async () => {
    cloud.addAccount('ana@example.test', 'password-1')
    await renderAt('/account')
    await signIn()
    const form = await screen.findByTestId('password-form')
    fireEvent.change(within(form).getByLabelText(a.newPassword), { target: { value: 'password-1' } })
    fireEvent.change(within(form).getByLabelText(a.confirmPassword), { target: { value: 'password-1' } })
    fireEvent.click(within(form).getByRole('button', { name: a.profile.changePassword }))
    expect(await within(form).findByRole('alert')).toHaveTextContent(a.errors['same-password'])
    fireEvent.change(within(form).getByLabelText(a.newPassword), { target: { value: 'password-9' } })
    fireEvent.change(within(form).getByLabelText(a.confirmPassword), { target: { value: 'password-9' } })
    fireEvent.click(within(form).getByRole('button', { name: a.profile.changePassword }))
    expect(await within(form).findByText(a.profile.passwordChanged)).toBeInTheDocument()
  })

  it('signs out to Home and never shows the previous account to the next one', async () => {
    cloud.addAccount('ana@example.test', 'password-1', { displayName: 'Ana' })
    cloud.addAccount('ben@example.test', 'password-1', { displayName: 'Ben' })
    await renderAt('/account')
    await signIn('ana@example.test')
    await waitFor(() => expect(useAuthStore.getState().profile?.displayName).toBe('Ana'))
    fireEvent.click(await screen.findByRole('button', { name: a.signOut }))
    await waitFor(() => expect(where()).toBe('/'))
    expect(useAuthStore.getState()).toMatchObject({ status: 'guest', user: null, profile: null, chessAccounts: {} })
    // Signed out, "/" is the public landing page again, not the app.
    expect(await screen.findByTestId('landing', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByTestId('sidebar-account')).toBeNull()

    // Every state the store passes through pairs Ben only with Ben's profile (or none yet).
    const seen: Array<string | null> = []
    const stop = useAuthStore.subscribe((state) => {
      if (state.user?.email === 'ben@example.test') seen.push(state.profile?.displayName ?? null)
    })
    await signIn('ben@example.test')
    await waitFor(() => expect(useAuthStore.getState().profile?.displayName).toBe('Ben'))
    stop()
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((name) => name === null || name === 'Ben')).toBe(true)
  })
})

describe('Arabic', () => {
  it('renders the sign-in screen and the landing page in Arabic', async () => {
    useLocaleStore.setState({ locale: 'ar' })
    const view = await renderAt('/login')
    expect(screen.getByRole('heading', { name: ar.auth.loginTitle })).toBeInTheDocument()
    expect(screen.getByLabelText(ar.auth.email)).toHaveAttribute('type', 'email')
    view.unmount()
    await renderAt('/')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(ar.landing.hero.titleTop)
    expect(document.documentElement.dir).toBe('rtl')
  })
})

describe('sign-in and sign-up layout (landing L5)', () => {
  const rule = (label: string) => screen.getByText(label).closest('li')!

  it('shows a live password checklist on sign up', async () => {
    await renderAt('/signup')
    const length = a.passwordRules.length(8)
    expect(within(rule(length)).getByText(`: ${a.passwordRules.unmet}`)).toBeInTheDocument()
    type(a.password, 'long-enough-1')
    expect(within(rule(length)).getByText(`: ${a.passwordRules.met}`)).toBeInTheDocument()
    expect(within(rule(a.passwordRules.match)).getByText(`: ${a.passwordRules.unmet}`)).toBeInTheDocument()
    type(a.confirmPassword, 'long-enough-1')
    expect(within(rule(a.passwordRules.match)).getByText(`: ${a.passwordRules.met}`)).toBeInTheDocument()
  })

  it('pairs each form with its own showcase headline, below the form title', async () => {
    const view = await renderAt('/login')
    const showcase = screen.getByRole('complementary', { name: en.landing.auth.showcaseLabel })
    expect(within(showcase).getByRole('heading', { level: 2 })).toHaveTextContent(en.landing.auth.login.title)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(a.loginTitle)
    view.unmount()
    await renderAt('/signup')
    expect(within(screen.getByRole('complementary')).getByRole('heading', { level: 2 })).toHaveTextContent(en.landing.auth.signup.title)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(a.signupTitle)
  })

  it('plays the next moves on the board as fields are completed, and takes them back', async () => {
    await renderAt('/login')
    const moves = screen.getByTestId('auth-moves')
    const settle = (ply: string) => waitFor(() => expect(moves).toHaveAttribute('data-ply', ply), { timeout: 4000 })
    await settle('1')
    type(a.email, 'ana@example.test')
    await settle('3')
    type(a.password, 'x')
    await settle('5')
    expect(moves).toHaveTextContent('1. e4e52. Nf3Nc63. Bc4')
    type(a.email, '')
    type(a.password, '')
    await settle('1')
  }, 15000)

  it('never promises guest mode on sign up (members-only when accounts are on)', async () => {
    await renderAt('/signup')
    expect(screen.getByTestId('signup')).not.toHaveTextContent(/guest/i)
  })

  it('Arabic has the same new keys', () => {
    expect(ar.auth.passwordRules.length(8)).toContain('8')
    expect(ar.landing.auth.signup.title.length).toBeGreaterThan(0)
  })
})
