import { useEffect, useRef } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import { soundForTransition } from '@/audio/move-sounds'
import type { SoundName } from '@/audio/move-sounds'
import { playSound, preloadSounds } from '@/audio/synth'
import type { GameSnapshot } from '@/chess'
import type { ChessStore } from '@/stores/chess.store'
import { useSoundStore } from '@/stores/sound.store'

/**
 * Overrides the automatic sound of one change of position: a sound, null for silence,
 * or undefined to keep `automatic`.
 */
export type SoundResolver = (automatic: SoundName | null, previous: GameSnapshot, next: GameSnapshot) => SoundName | null | undefined

/** Plays piece sounds for one board's store: moves, navigation steps and undo. Loads the sound files ahead of time. */
export function useMoveSounds(store: StoreApi<ChessStore>, resolve?: SoundResolver): void {
  const resolveRef = useRef(resolve)
  useEffect(() => {
    resolveRef.current = resolve
  }, [resolve])

  useEffect(() => {
    if (useSoundStore.getState().enabled) void preloadSounds()
    const stopSound = useSoundStore.subscribe((state) => {
      if (state.enabled) void preloadSounds()
    })
    const stopBoard = store.subscribe((state, previous) => {
      if (state.snapshot === previous.snapshot || !useSoundStore.getState().enabled) return
      const automatic = soundForTransition(previous.snapshot, state.snapshot)
      const override = resolveRef.current?.(automatic, previous.snapshot, state.snapshot)
      const sound = override === undefined ? automatic : override
      if (sound !== null) playSound(sound)
    })
    return () => {
      stopSound()
      stopBoard()
    }
  }, [store])
}
