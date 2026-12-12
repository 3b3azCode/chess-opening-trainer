import { useEffect, useRef } from 'react'
import { useActivityStore } from '@/stores/activity.store'

/** Counts one opening view each time a page of that opening is entered. */
export function useViewedOpening(openingId: string): void {
  const viewed = useRef<string | null>(null)
  useEffect(() => {
    if (viewed.current === openingId) return
    viewed.current = openingId
    useActivityStore.getState().record('opening')
  }, [openingId])
}
