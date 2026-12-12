/**
 * Active annotation style (colors, opacity, widths), edited in Settings. Stored under its own key
 * as the canonical string of serializeAnnotationStyle, which is also what the account sync sends.
 */
import { create } from 'zustand'
import { DEFAULT_ANNOTATION_STYLE, mergeAnnotationStyle, parseAnnotationStyle, serializeAnnotationStyle } from '@/themes/annotation-style'
import type { AnnotationStyle } from '@/themes/annotation-style'

export const ANNOTATIONS_KEY = 'cot.annotations'

function read(): AnnotationStyle {
  try {
    return parseAnnotationStyle(window.localStorage.getItem(ANNOTATIONS_KEY)) ?? DEFAULT_ANNOTATION_STYLE
  } catch {
    return DEFAULT_ANNOTATION_STYLE
  }
}

function save(style: AnnotationStyle): AnnotationStyle {
  try {
    window.localStorage.setItem(ANNOTATIONS_KEY, serializeAnnotationStyle(style))
  } catch {
    // Storage unavailable: the style still applies for this visit.
  }
  return style
}

interface AnnotationStyleState {
  readonly style: AnnotationStyle
  readonly setStyle: (patch: Parameters<typeof mergeAnnotationStyle>[1]) => void
  readonly resetStyle: () => void
}

export const useAnnotationStyleStore = create<AnnotationStyleState>()((set) => ({
  style: read(),
  setStyle: (patch) => set((state) => ({ style: save(mergeAnnotationStyle(state.style, patch)) })),
  resetStyle: () => set({ style: save(DEFAULT_ANNOTATION_STYLE) }),
}))

// Another tab changed it: take its style, so the next change here does not write the old one back.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === ANNOTATIONS_KEY) useAnnotationStyleStore.setState({ style: read() })
  })
}

export const useAnnotationStyle = (): AnnotationStyle => useAnnotationStyleStore((state) => state.style)
