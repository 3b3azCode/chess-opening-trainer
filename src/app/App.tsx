import { useEffect } from 'react'
import type { ComponentType } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppGate } from '@/app/routing/AppGate'
import {
  AccountPage,
  AdminPage,
  FreeAnalysisPage,
  GameImportPage,
  HomePage,
  LearnPage,
  OpeningDetailPage,
  OpeningExplorerPage,
  OpeningLibraryPage,
  PlayPage,
  PracticePage, PuzzlesPage,
  ProgressPage,
  SettingsPage,
} from '@/app/routing/lazy-pages'
import { AuthLayout } from '@/app/routing/AuthLayout'
import { useMigrationWatcher } from '@/features/account/useMigrationWatcher'
import { useAuthStore } from '@/stores/auth.store'
import { initSync } from '@/stores/sync.store'
import { initUsage } from '@/stores/usage'
import { AuthCallbackPage, ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from '@/features/account/AuthPages'

/** Sidebar sections with a single page (Home and Openings have their own routes below). */
const PAGES: Readonly<Record<string, ComponentType>> = {
  '/learn': LearnPage,
  '/practice': PracticePage,
  '/puzzles': PuzzlesPage,
  '/play': PlayPage,
  '/analysis': GameImportPage,
  '/progress': ProgressPage,
  '/settings': SettingsPage,
}

/**
 * Three separate shells: the public landing page and the app share one gate (AppGate decides
 * per auth state), the account forms have their own layout without the app sidebar.
 */
export function App() {
  // Resolve the account session once, before the gate decides (no-op in guest-only installs).
  useEffect(() => {
    void useAuthStore.getState().start()
  }, [])
  // Account-level services live above the route shells, so switching shells never resets them.
  useEffect(() => initSync(), [])
  useEffect(() => initUsage(), [])
  useMigrationWatcher()
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
      </Route>
      <Route element={<AppGate />}>
        <Route index element={<HomePage />} />
        <Route path="/openings" element={<OpeningLibraryPage />} />
        <Route path="/openings/:openingId" element={<OpeningDetailPage />} />
        <Route path="/openings/:openingId/explore" element={<OpeningExplorerPage />} />
        <Route path="/analysis/free" element={<FreeAnalysisPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/admin" element={<AdminPage />} />
        {Object.entries(PAGES).map(([path, Page]) => (
          <Route key={path} path={path} element={<Page />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}