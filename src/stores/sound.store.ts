import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SoundState {
  enabled: boolean
  toggleSound: () => void
}

/** Piece sound on/off. Its own storage key; "cot.ui" is left untouched. */
export const useSoundStore = create<SoundState>()(
  persist(
    (set) => ({
      enabled: true,
      toggleSound: () => set((state) => ({ enabled: !state.enabled })),
    }),
    { name: 'cot.sound' },
  ),
)
