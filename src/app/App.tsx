import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { HomePage } from '@/app/pages/HomePage'
import { OpeningDetailPage } from '@/app/pages/OpeningDetailPage'
import { OpeningExplorerPage } from '@/app/pages/OpeningExplorerPage'
import { OpeningLibraryPage } from '@/app/pages/OpeningLibraryPage'
import { FreeAnalysisPage } from '@/app/pages/FreeAnalysisPage'
import { GameImportPage } from '@/app/pages/GameImportPage'
import { LearnPage } from '@/app/pages/LearnPage'
import { PlayPage } from '@/features/play/PlayPage'
import { PracticePage } from '@/app/pages/PracticePage'
import { ProgressPage } from '@/features/progress/ProgressPage'
import { AppGate } from '@/app/routing/AppGate'
import { AuthLayout } from '@/app/routing/AuthLayout'
import { useMigrationWatcher } from '@/features/account/useMigrationWatcher'
import { useAuthStore } from '@/stores/auth.store'
import { initSync } from '@/stores/sync.store'
import { AccountPage } from '@/features/account/AccountPage'
import { AuthCallbackPage, ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from '@/features/account/AuthPages'
import { PlaceholderPage } from '@/components/ui/PlaceholderPage'

/** Sections that are already functional (the rest show their scheduled phase). */
const PAGES: Readonly<Record<string, () => React.JSX.Element>> = {
  '/learn': LearnPage,
  '/practice': PracticePage,
  '/play': PlayPage,
  '/analysis': GameImportPage,
  '/progress': ProgressPage,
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
        {NAV_ITEMS.filter((item) => item.path !== '/' && item.path !== '/openings').map((item) => (
          <Route
            key={item.path}
            path={item.path}
            element={(() => {
              const Page = PAGES[item.path]
              return Page !== undefined ? (
                <Page />
              ) : (
                <PlaceholderPage path={item.path} title={item.label} description={item.description} phase={item.phase} />
              )
            })()}
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}