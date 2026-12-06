import { Navigate, Route, Routes } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { HomePage } from '@/app/pages/HomePage'
import { OpeningDetailPage } from '@/app/pages/OpeningDetailPage'
import { OpeningExplorerPage } from '@/app/pages/OpeningExplorerPage'
import { OpeningLibraryPage } from '@/app/pages/OpeningLibraryPage'
import { PracticePage } from '@/app/pages/PracticePage'
import { AppLayout } from '@/components/layout/AppLayout'
import { PlaceholderPage } from '@/components/ui/PlaceholderPage'

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/openings" element={<OpeningLibraryPage />} />
        <Route path="/openings/:openingId" element={<OpeningDetailPage />} />
        <Route path="/openings/:openingId/explore" element={<OpeningExplorerPage />} />
        {NAV_ITEMS.filter((item) => item.path !== '/' && item.path !== '/openings').map((item) => (
          <Route
            key={item.path}
            path={item.path}
            element={
              item.path === '/practice' ? (
                <PracticePage />
              ) : (
                <PlaceholderPage
                  path={item.path}
                  title={item.label}
                  description={item.description}
                  phase={item.phase}
                />
              )
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}