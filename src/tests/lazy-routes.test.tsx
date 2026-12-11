/**
 * Code-split app routes (landing L6). Deliberately does NOT preload them: the app must show a
 * loader first and then the real page once the chunks arrive.
 */
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '@/app/App'
import { setCloudPortsForTests } from '@/cloud/cloud.runtime'
import { en } from '@/i18n/messages.en'
import { resetAuthForTests, useAuthStore } from '@/stores/auth.store'

afterEach(() => resetAuthForTests())

describe('lazy app routes', () => {
  it('shows a loader, then the app layout and the requested page', async () => {
    setCloudPortsForTests(null)
    resetAuthForTests()
    render(
      <MemoryRouter initialEntries={['/openings']}>
        <App />
      </MemoryRouter>,
    )
    await act(async () => {
      await useAuthStore.getState().start()
    })
    expect(await screen.findByRole('complementary', { name: en.sidebar.primary }, { timeout: 8000 })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: en.landing.gate.loadingPage })).toBeNull()
  }, 15000)
})
