import { Navigate, Route, Routes } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { HomePage } from '@/app/pages/HomePage'
import { AppLayout } from '@/components/layout/AppLayout'
import { PlaceholderPage } from '@/components/ui/PlaceholderPage'

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        {NAV_ITEMS.filter((item) => item.path !== '/').map((item) => (
          <Route
            key={item.path}
            path={item.path}
            element={
              <PlaceholderPage
                title={item.label}
                description={item.description}
                phase={item.phase}
              />
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}