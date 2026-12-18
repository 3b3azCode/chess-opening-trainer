/**
 * Registered openings. Adding an opening = adding its definition to OPENING_DEFINITIONS;
 * nothing else in the architecture changes.
 *
 * Graphs are built and validated lazily, once per opening, on first use.
 */
import { caroKann } from './data/caro-kann/index.ts'
import { italianGame } from './data/italian-game/index.ts'
import { sicilianNajdorf } from './data/sicilian-najdorf/index.ts'
import type { OpeningDefinition, ValidationIssue } from './opening.types.ts'
import { buildRepertoireGraph } from './repertoire.graph.ts'
import { RepertoireService } from './repertoire.service.ts'

export const OPENING_DEFINITIONS: readonly OpeningDefinition[] = [italianGame, caroKann, sicilianNajdorf]

export class RepertoireValidationError extends Error {
  readonly issues: readonly ValidationIssue[]

  constructor(openingId: string, issues: readonly ValidationIssue[]) {
    super(
      `Opening "${openingId}" failed validation with ${issues.length} issue(s):\n` +
        issues.map((issue) => `- ${issue.where}: ${issue.message}`).join('\n'),
    )
    this.name = 'RepertoireValidationError'
    this.issues = issues
  }
}

const services = new Map<string, RepertoireService>()

export function listOpenings(): readonly OpeningDefinition[] {
  return OPENING_DEFINITIONS
}

export function getOpeningDefinition(id: string): OpeningDefinition | null {
  return OPENING_DEFINITIONS.find((opening) => opening.id === id) ?? null
}

/** Builds (once) and returns the repertoire of an opening. Throws if its data is invalid. */
export function getRepertoire(id: string): RepertoireService | null {
  const cached = services.get(id)
  if (cached !== undefined) return cached
  const definition = getOpeningDefinition(id)
  if (definition === null) return null
  const { graph, issues } = buildRepertoireGraph(definition)
  if (graph === null || issues.length > 0) throw new RepertoireValidationError(id, issues)
  const service = new RepertoireService(graph)
  services.set(id, service)
  return service
}

export function getAllRepertoires(): readonly RepertoireService[] {
  return OPENING_DEFINITIONS.map((opening) => getRepertoire(opening.id)!).filter(Boolean)
}
