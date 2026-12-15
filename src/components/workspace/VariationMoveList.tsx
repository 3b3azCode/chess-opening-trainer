import { ChevronDown, ChevronRight, CornerUpLeft, GitBranch, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { MoveTreeView, TreeNodeView } from '@/chess'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import { scrollIntoContainer } from '@/utils/scroll'
import type { ChessStore } from '@/stores/chess.store'
import type { MoveBadge } from './MoveHistory'

interface VariationMoveListProps {
  store: StoreApi<ChessStore>
  /** Classification badge for a node (original, variation and exploration badges stay separate). */
  badgeFor?: (nodeId: string) => MoveBadge | null
  className?: string
  /** Label shown for non-main lines (default: Variation). */
  variationKind?: 'variation' | 'exploratory'
}

/**
 * Compact chess notation for the whole move tree: the main line flows inline, every alternative
 * continuation is an indented, collapsible block (nested to any depth). Clicking a move makes
 * its line active and shows that position. Numbering follows the start FEN (Black-first aware).
 */
export function VariationMoveList({ store, badgeFor, className, variationKind = 'variation' }: VariationMoveListProps) {
  const { m } = useI18n()
  const snapshot = useStore(store, (s) => s.snapshot)
  const tree = store.getState().getTree()
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [confirming, setConfirming] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const actions = store.getState()

  useEffect(() => {
    // Scroll the list itself only: never the page (the board must stay in view on mobile).
    const container = containerRef.current
    const active = container?.querySelector<HTMLElement>('[aria-current="step"]')
    if (container != null && active != null) scrollIntoContainer(container, active)
  }, [snapshot.nodeId, snapshot.treeVersion])

  const nodes = tree.nodes
  const at = (id: string): TreeNodeView | undefined => nodes.get(id)

  // The first node of the active line that is not on the main line = the active variation root.
  const variationRoot = firstOffMain(snapshot.nodeIds, tree, snapshot.nodeId)
  const branchPointId = variationRoot === null ? null : (at(variationRoot)?.parentId ?? null)
  const mainAncestor = nearestMainAncestor(tree, snapshot.nodeId)

  if (snapshot.moves.length === 0 && !snapshot.hasVariations) {
    return <div className={`px-4 py-3 text-sm text-fg-subtle ${className ?? ''}`}>{m.moves.empty}</div>
  }

  const token = (node: TreeNodeView, forceNumber: boolean, cell = false): ReactNode => {
    const record = node.record
    if (record === null) return null
    const badge = badgeFor?.(node.id) ?? null
    const current = node.id === snapshot.nodeId
    const numberText = cell ? '' : record.color === 'w' ? `${record.moveNumber}.` : forceNumber ? `${record.moveNumber}...` : ''
    const label = m.moves.moveAria(record.color, record.moveNumber, record.san)
    return (
      <span key={node.id} className={cell ? 'flex min-w-0' : 'inline-flex items-center'}>
        {numberText !== '' && <span className="ps-1 pe-0.5 text-fg-subtle tabular-nums">{numberText}</span>}
        <button
          type="button"
          onClick={() => actions.goToNode(node.id)}
          aria-current={current ? 'step' : undefined}
          aria-label={badge === null ? label : `${label} — ${badge.label}`}
          title={badge?.label}
          className={`${cell ? 'flex w-full' : 'inline-flex'} items-center gap-1.5 rounded-sm px-2 py-1 max-lg:py-2 font-semibold transition-colors ${
            current ? 'bg-secondary/15 text-fg ring-1 ring-inset ring-secondary/30' : 'text-fg-muted hover:bg-fg/5 hover:text-fg'
          }`}
        >
          {badge !== null && <MoveClassificationBadge kind={badge.kind} label={badge.label} size={18} />}
          {record.san}
        </button>
      </span>
    )
  }

  /** The main line as a table: move number | White | Black. Alternatives interrupt the table as full-width blocks. */
  const renderTable = (parentId: string): ReactNode[] => {
    const out: ReactNode[] = []
    let row: { n: number; w: ReactNode; b: ReactNode; key: string } | null = null
    const flush = (): void => {
      if (row === null) return
      const { n, w, b, key } = row
      out.push(
        <div key={`row-${key}`} role="listitem" className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-x-1 rounded-sm px-1 py-0.5 even:bg-fg/[0.025]">
          <span className="text-end text-xs font-medium tabular-nums text-fg-subtle">{w === null ? `${n}...` : `${n}.`}</span>
          {w ?? <span className="px-2 text-fg-subtle">…</span>}
          {b ?? <span />}
        </div>,
      )
      row = null
    }
    let current = at(parentId)
    while (current !== undefined && current.children.length > 0) {
      const main = at(current.children[0] as string) as TreeNodeView
      const record = main.record
      if (record !== null) {
        const cell = token(main, false, true)
        if (record.color === 'w') {
          flush()
          row = { n: record.moveNumber, w: cell, b: null, key: main.id }
        } else if (row !== null && row.n === record.moveNumber && row.b === null) {
          row.b = cell
        } else {
          flush()
          row = { n: record.moveNumber, w: null, b: cell, key: main.id }
        }
      }
      const alternatives = current.children.slice(1)
      if (alternatives.length > 0) {
        flush()
        for (const alternativeId of alternatives) out.push(renderVariation(alternativeId, 1))
      }
      current = main
    }
    flush()
    return out
  }

  const renderFrom = (parentId: string, forceNumber: boolean, depth: number): ReactNode[] => {
    const out: ReactNode[] = []
    let current = at(parentId)
    let force = forceNumber
    while (current !== undefined && current.children.length > 0) {
      const mainId = current.children[0] as string
      const main = at(mainId) as TreeNodeView
      out.push(token(main, force))
      force = false
      for (const alternativeId of current.children.slice(1)) {
        out.push(renderVariation(alternativeId, depth + 1))
        force = true
      }
      current = main
    }
    return out
  }

  const renderVariation = (firstId: string, depth: number): ReactNode => {
    const first = at(firstId) as TreeNodeView
    const isCollapsed = collapsed.has(firstId)
    const length = countLine(tree, firstId)
    return (
      <div
        key={`v-${firstId}`}
        data-testid="variation-block"
        data-depth={depth}
        className="my-0.5 basis-full border-s-2 border-line ps-2"
        style={{ marginInlineStart: Math.min(depth, 4) * 6 }}
      >
        <div className="flex flex-wrap items-center gap-y-0.5">
          <button
            type="button"
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? m.moves.expand : m.moves.collapse}
            title={m.moves.variationAria(length)}
            onClick={() =>
              setCollapsed((previous) => {
                const next = new Set(previous)
                if (next.has(firstId)) next.delete(firstId)
                else next.add(firstId)
                return next
              })
            }
            className="me-0.5 text-fg-subtle hover:text-fg"
          >
            {isCollapsed ? <SmoothIcon icon={ChevronRight} className="size-3.5" /> : <SmoothIcon icon={ChevronDown} className="size-3.5" />}
          </button>
          {isCollapsed ? (
            <>
              {token(first, true)}
              <span className="text-fg-subtle">…</span>
            </>
          ) : (
            <>
              {token(first, true)}
              {renderFrom(firstId, false, depth)}
            </>
          )}
        </div>
      </div>
    )
  }

  const onMain = snapshot.lineKind === 'main'
  const kindLabel = onMain ? m.moves.mainLine : variationKind === 'exploratory' ? m.moves.exploratoryLine : m.moves.variationLine

  return (
    <div className={`flex min-h-0 flex-col ${className ?? ''}`}>
      <div className="flex items-center gap-1.5 border-b border-line px-3 py-1 text-xs">
        <SmoothIcon icon={GitBranch} className="size-3.5 text-fg-subtle" />
        <span data-testid="line-kind" data-kind={snapshot.lineKind} className={`font-semibold ${onMain ? 'text-fg-muted' : 'text-secondary'}`}>
          {kindLabel}
        </span>
        <span className="flex-1" />
        {!onMain && branchPointId !== null && (
          <button type="button" onClick={() => actions.goToNode(branchPointId)} className="rounded-sm px-1.5 py-0.5 text-fg-muted hover:bg-elevated hover:text-fg">
            {m.moves.toBranchPoint}
          </button>
        )}
        {!onMain && (
          <button
            type="button"
            onClick={() => actions.goToNode(mainAncestor)}
            className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-semibold text-fg-muted hover:bg-elevated hover:text-fg"
          >
            <SmoothIcon icon={CornerUpLeft} className="size-3.5" />
            {m.moves.returnToMain}
          </button>
        )}
        {!onMain && variationRoot !== null && confirming !== variationRoot && (
          <button
            type="button"
            aria-label={m.moves.deleteVariation}
            title={m.moves.deleteVariation}
            onClick={() => setConfirming(variationRoot)}
            className="rounded-sm p-1 text-fg-muted hover:bg-elevated hover:text-danger"
          >
            <SmoothIcon icon={Trash2} className="size-3.5" />
          </button>
        )}
      </div>
      {confirming !== null && variationRoot === confirming && (
        <div role="alertdialog" aria-label={m.moves.deleteVariation} className="flex flex-wrap items-center gap-2 border-b border-line bg-danger/10 px-3 py-1.5 text-xs">
          <span className="min-w-0 flex-1">{m.moves.confirmDelete}</span>
          <button
            type="button"
            onClick={() => {
              actions.deleteBranch(confirming)
              setConfirming(null)
            }}
            className="rounded-sm bg-danger px-2 py-0.5 font-semibold text-white"
          >
            {m.moves.confirmYes}
          </button>
          <button type="button" onClick={() => setConfirming(null)} className="rounded-sm bg-elevated px-2 py-0.5 font-semibold">
            {m.moves.confirmNo}
          </button>
        </div>
      )}
      <div
        ref={containerRef}
        role="list"
        aria-label={m.moves.history}
        dir="ltr"
        className="flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-2 py-2 text-sm"
      >
        {renderTable(tree.rootId)}
      </div>
    </div>
  )
}

function countLine(tree: MoveTreeView, firstId: string): number {
  let count = 0
  for (let node = tree.nodes.get(firstId); node !== undefined; node = tree.nodes.get(node.children[0] ?? '')) count += 1
  return count
}

/** First node of the active line (root to current) that is not on the main line. */
function firstOffMain(nodeIds: readonly string[], tree: MoveTreeView, currentId: string): string | null {
  const index = nodeIds.indexOf(currentId)
  const upTo = index === -1 ? [] : nodeIds.slice(0, index + 1)
  for (const id of upTo) if (tree.nodes.get(id)?.onMainLine === false) return id
  return null
}

function nearestMainAncestor(tree: MoveTreeView, id: string): string {
  let node = tree.nodes.get(id)
  while (node !== undefined && !node.onMainLine && node.parentId !== null) node = tree.nodes.get(node.parentId)
  return node?.id ?? tree.rootId
}
