/**
 * Active annotation style (colors, opacity, widths). Not persisted yet: the Settings page and its
 * persistence are Phase 8, which only has to call `setStyle` / `resetStyle` from the UI.
 */
import { create } from 'zustand'
import { DEFAULT_ANNOTATION_STYLE, mergeAnnotationStyle } from '@/themes/annotation-style'
import type { AnnotationStyle } from '@/themes/annotation-style'

interface AnnotationStyleState {
  readonly style: AnnotationStyle
  readonly setStyle: (patch: Parameters<typeof mergeAnnotationStyle>[1]) => void
  readonly resetStyle: () => void
}

export const useAnnotationStyleStore = create<AnnotationStyleState>()((set) => ({
  style: DEFAULT_ANNOTATION_STYLE,
  setStyle: (patch) => set((state) => ({ style: mergeAnnotationStyle(state.style, patch) })),
  resetStyle: () => set({ style: DEFAULT_ANNOTATION_STYLE }),
}))

export const useAnnotationStyle = (): AnnotationStyle => useAnnotationStyleStore((state) => state.style)
