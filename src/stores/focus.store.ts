import { create } from 'zustand'

/**
 * Focus mode: the page asks the app shell to hide its navigation (sidebar, phone tab bar) so only
 * the board and the essentials remain. Not saved: it ends when the page that started it unmounts.
 */
interface FocusState {
  readonly focus: boolean
  setFocus: (focus: boolean) => void
}

export const useFocusStore = create<FocusState>()((set) => ({
  focus: false,
  setFocus: (focus) => set({ focus }),
}))
