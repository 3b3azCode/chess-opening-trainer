import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from '@/app/App'
import { preloadFirstScreen } from '@/app/routing/lazy-pages'
import { installStaleBuildReload } from '@/app/routing/stale-build'
import { AUTH_STORAGE_KEY, cloudConfig } from '@/cloud/cloud.config'
import { StartupSplash } from '@/components/layout/StartupSplash'
import '@/styles/index.css'
import { installMagnetic } from '@/utils/magnetic'

const container = document.getElementById('root')
if (!container) {
  throw new Error('Root element #root was not found in index.html')
}

function hasStoredSession(): boolean {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEY) !== null
  } catch {
    return false
  }
}
// A code file of an older deploy that is gone: reload once to get the new build.
installStaleBuildReload()

// A visitor of an installation with accounts gets the landing page or the sign-in form instead.
if (!cloudConfig.ok || hasStoredSession()) preloadFirstScreen(window.location.pathname)

// The main call-to-action buttons (data-magnetic) lean toward the mouse.
installMagnetic()

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      {/* Outside the routes: shown once per browser, never on navigation. */}
      <StartupSplash />
    </BrowserRouter>
  </StrictMode>,
)