import { useEffect } from 'react'
import { useAuthStore } from '@/stores/auth.store'
import { useMigrationStore } from '@/stores/migration.store'

/**
 * Re-evaluates the offer whenever the signed-in account changes. Mounted once at the app root,
 * outside the route shells: signing out swaps the app for the landing page, and the next sign-in
 * must still be seen as a change of account.
 */
export function useMigrationWatcher(): void {
  const userId = useAuthStore((state) => (state.status === 'signed-in' ? (state.user?.id ?? null) : null))
  const evaluate = useMigrationStore((state) => state.evaluate)
  useEffect(() => {
    evaluate(userId)
  }, [userId, evaluate])
}
