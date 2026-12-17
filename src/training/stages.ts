/**
 * The three learning stages of a line, in order (2026-12-17 redesign). One vocabulary everywhere:
 * - learn: read the line with its ideas (the opening explorer);
 * - train: play the moves with arrows and help (training mode "learn");
 * - practice: play from memory, answers hidden (training modes "drill" and "guided"; hints recorded).
 * Mistake review ("review") is not a stage.
 *
 * Each stage has its own colour: blue, teal and purple. Green stays reserved for main buttons
 * (CLAUDE.md 60/30/10 rule, kept by the user for this redesign).
 */
import type { TrainingMode } from './training.types'

export type LearningStage = 'learn' | 'train' | 'practice'

export const STAGES: readonly LearningStage[] = ['learn', 'train', 'practice']

export const STAGE_TINT: Readonly<Record<LearningStage, string>> = {
  learn: '#60a5fa',
  train: '#2dd4bf',
  practice: '#a78bfa',
}

/** The stage a training mode belongs to; null for mistake review. */
export function stageOfMode(mode: TrainingMode): LearningStage | null {
  if (mode === 'learn') return 'train'
  if (mode === 'drill' || mode === 'guided') return 'practice'
  return null
}
