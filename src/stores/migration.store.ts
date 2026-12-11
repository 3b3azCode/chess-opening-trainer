/**
 * Consent-based import of this browser's guest data into the signed-in account (Phase 7.5.3).
 *
 * - Never automatic: the user chooses Import, Not now (asked again next time) or Keep separate
 *   (not asked again for the same local data).
 * - The decision is remembered per account AND per local data fingerprint in "cot.migration", so
 *   new guest progress made later is offered again, and another account is asked separately.
 * - Local data is never deleted or changed here. The import is verified by reading the account
 *   back; only then is it marked as imported.
 */
import { create } from 'zustand'
import type { AuthErrorCode, ChessAccounts, DataPort } from '@/cloud/auth.port'
import type { LocalData, LocalSummary, MigrationPlan } from '@/cloud/migration'
import { hasLocalProgress, localFingerprint, planIsEmpty, planMigration, summarizeLocal, verifyMigration } from '@/cloud/migration'
import { useLocaleStore } from '@/i18n/locale.store'
import { backdropStore } from '@/stores/backdrop.store'
import { useProgressStore } from '@/stores/progress.store'
import { useSoundStore } from '@/stores/sound.store'
import { themeStore } from '@/stores/theme.store'

export const MIGRATION_KEY = 'cot.migration'
const SOURCE_KEY = 'cot.review.source'

export type MigrationDecision = 'imported' | 'declined'

interface StoredDecision {
  readonly state: MigrationDecision
  readonly fingerprint: string
  readonly at: number
}

export interface MigrationReport {
  readonly sessions: number
  readonly positions: number
  readonly lines: number
  readonly settings: number
  readonly chess: number
}

export type MigrationPhase = 'idle' | 'offer' | 'running' | 'done' | 'error'

export interface MigrationState {
  readonly phase: MigrationPhase
  /** Account the current offer / result belongs to. */
  readonly userId: string | null
  readonly local: LocalSummary | null
  /** Stored decision for the current account and local data, if any. */
  readonly decision: MigrationDecision | null
  readonly report: MigrationReport | null
  readonly error: AuthErrorCode | null
  /** The offer dialog is open (Not now closes it without a decision). */
  readonly dialogOpen: boolean
}

export interface MigrationActions {
  /** Looks at the local data for this account: opens the offer when there is something new. */
  readonly evaluate: (userId: string | null) => void
  readonly run: (data: DataPort) => Promise<void>
  readonly decline: () => void
  readonly dismiss: () => void
  readonly reopen: () => void
}

function readChess(): ChessAccounts {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SOURCE_KEY) ?? 'null') as { provider?: unknown; username?: unknown } | null
    if ((parsed?.provider === 'chesscom' || parsed?.provider === 'lichess') && typeof parsed.username === 'string') return { [parsed.provider]: parsed.username }
  } catch {
    // Corrupted preference: nothing to import.
  }
  return {}
}

/** This browser's guest data, read from the existing stores (nothing is copied or changed). */
export function readLocalData(): LocalData {
  return {
    progress: useProgressStore.getState().progress,
    settings: {
      theme: themeStore.getState().theme,
      locale: useLocaleStore.getState().locale,
      sound: useSoundStore.getState().enabled,
      backdrop: backdropStore.getState().enabled,
    },
    chess: readChess(),
  }
}

function readDecisions(): Record<string, StoredDecision> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MIGRATION_KEY) ?? '{}') as unknown
    return parsed !== null && typeof parsed === 'object' ? (parsed as Record<string, StoredDecision>) : {}
  } catch {
    return {}
  }
}

function writeDecision(userId: string, decision: StoredDecision): void {
  try {
    window.localStorage.setItem(MIGRATION_KEY, JSON.stringify({ ...readDecisions(), [userId]: decision }))
  } catch {
    // Storage full or unavailable: the offer simply comes back next time.
  }
}

function reportOf(plan: MigrationPlan): MigrationReport {
  return {
    sessions: plan.sessions.length,
    positions: plan.cards.length,
    lines: plan.lines.length,
    settings: plan.settings === null ? 0 : Object.keys(plan.settings).length,
    chess: plan.chess.length,
  }
}

const IDLE: MigrationState = { phase: 'idle', userId: null, local: null, decision: null, report: null, error: null, dialogOpen: false }

export const useMigrationStore = create<MigrationState & MigrationActions>()((set, get) => ({
  ...IDLE,
  evaluate: (userId) => {
    if (userId === null) {
      set(IDLE)
      return
    }
    if (get().phase === 'running') return
    const local = readLocalData()
    if (!hasLocalProgress(local)) {
      set({ ...IDLE, userId })
      return
    }
    const stored = readDecisions()[userId]
    const fingerprint = localFingerprint(local.progress)
    const decision = stored !== undefined && stored.fingerprint === fingerprint ? stored.state : null
    // Same account and data as the open offer: keep whatever the user is looking at.
    if (get().userId === userId && get().phase !== 'idle' && decision === get().decision) return
    set({ ...IDLE, userId, local: summarizeLocal(local), decision, phase: decision === null ? 'offer' : 'idle', dialogOpen: decision === null })
  },
  run: async (data) => {
    const { userId } = get()
    if (userId === null || get().phase === 'running') return
    set({ phase: 'running', error: null, dialogOpen: true })
    const local = readLocalData()
    const fingerprint = localFingerprint(local.progress)
    const before = await data.fetchRemote(userId)
    if (!before.ok) {
      set({ phase: 'error', error: before.error })
      return
    }
    const plan = planMigration(local, before.value)
    if (!planIsEmpty(plan)) {
      const uploaded = await data.upload(userId, plan)
      if (!uploaded.ok) {
        set({ phase: 'error', error: uploaded.error })
        return
      }
      const after = await data.fetchRemote(userId)
      if (!after.ok) {
        set({ phase: 'error', error: after.error })
        return
      }
      if (!verifyMigration(plan, after.value).ok) {
        set({ phase: 'error', error: 'unknown' })
        return
      }
    }
    // The account may have changed while uploading: the result belongs to the account it ran for.
    if (get().userId !== userId) return
    writeDecision(userId, { state: 'imported', fingerprint, at: Date.now() })
    set({ phase: 'done', decision: 'imported', report: reportOf(plan), error: null })
  },
  decline: () => {
    const { userId } = get()
    if (userId === null) return
    writeDecision(userId, { state: 'declined', fingerprint: localFingerprint(readLocalData().progress), at: Date.now() })
    set({ phase: 'idle', decision: 'declined', dialogOpen: false })
  },
  dismiss: () => set((state) => ({ dialogOpen: false, phase: state.phase === 'done' || state.phase === 'error' ? 'idle' : state.phase })),
  reopen: () => set((state) => (state.userId === null || state.local === null ? {} : { phase: 'offer', dialogOpen: true, error: null, report: null })),
}))

/** TEST ONLY */
export function resetMigrationForTests(): void {
  useMigrationStore.setState(IDLE)
}
