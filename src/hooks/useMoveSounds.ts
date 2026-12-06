import { useEffect } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import { soundForTransition } from '@/audio/move-sounds'
import { playSound } from '@/audio/synth'
import type { ChessStore } from '@/stores/chess.store'
import { useSoundStore } from '@/stores/sound.store'

/** Plays piece sounds for one board's store: moves, navigation steps and undo. */
export function useMoveSounds(store: StoreApi<ChessStore>): void {
  useEffect(
    () =>
      store.subscribe((state, previous) => {
        if (state.snapshot === previous.snapshot || !useSoundStore.getState().enabled) return
        const sound = soundForTransition(previous.snapshot, state.snapshot)
        if (sound !== null) playSound(sound)
      }),
    [store],
  )
}
