/**
 * How far the visible account form is filled in, shared with the decorative board beside it
 * (AuthShowcase): every completed field plays the next moves. Only the count of completed
 * fields is kept here, never what was typed.
 */
import { useEffect } from 'react'
import { create } from 'zustand'

interface AuthProgressState {
  /** 0 (empty) to 1 (every required field is complete). */
  readonly progress: number
}

export const useAuthProgressStore = create<AuthProgressState>()(() => ({ progress: 0 }))

/** Publishes the form's progress while the form is on screen. */
export function useAuthProgress(completed: readonly boolean[]): void {
  const progress = completed.filter(Boolean).length / completed.length
  useEffect(() => {
    useAuthProgressStore.setState({ progress })
  }, [progress])
  useEffect(() => () => useAuthProgressStore.setState({ progress: 0 }), [])
}
