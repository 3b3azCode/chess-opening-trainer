import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EnginePanel } from '@/components/analysis/EnginePanel'
import { EvalBar } from '@/components/analysis/EvalBar'
import { evalBarStateOf } from '@/components/analysis/evalBarState'
import type { AnalysisResult } from '@/engine'
import { DEFAULT_ENGINE_CONFIG } from '@/engine'
import { createEngineStore } from '@/stores/engine.store'
import type { EngineStore } from '@/stores/engine.store'
import { MT_BUILD } from './helpers/mockEngine'

function result(overrides: Partial<AnalysisResult> = {}): AnalysisResult {
  return {
    searchId: 1,
    positionKey: 'k',
    fen: 'f',
    turn: 'w',
    buildId: MT_BUILD.id,
    engineName: 'Stockfish 19 WASM Multithreaded',
    depth: 16,
    targetDepth: 16,
    multiPv: 3,
    lines: [
      {
        multipv: 1,
        depth: 16,
        seldepth: 20,
        score: { kind: 'cp', cp: 34 },
        rawScore: { kind: 'cp', value: 34 },
        pvUci: ['e2e4', 'e7e5'],
        pvSan: ['e4', 'e5'],
        nodes: 1000,
        nps: 800000,
        timeMs: 10,
      },
    ],
    bestMove: 'e2e4',
    ponder: null,
    complete: true,
    nodes: 1000,
    nps: 800000,
    timeMs: 10,
    ...overrides,
  } as AnalysisResult
}

function fill(): HTMLElement | undefined {
  const bar = screen.getByTestId('eval-bar')
  return Array.from(bar.querySelectorAll<HTMLElement>('div')).find((el) => el.style.height.endsWith('%'))
}

describe('evalBarStateOf', () => {
  const base = { status: 'ready', analysis: null, terminal: null } as const

  it('distinguishes loading, pending, error and score', () => {
    expect(evalBarStateOf({ ...base, status: 'loading' })).toEqual({ kind: 'loading' })
    expect(evalBarStateOf({ ...base, status: 'analyzing' })).toEqual({ kind: 'pending' })
    expect(evalBarStateOf({ ...base, status: 'error', analysis: result() })).toEqual({ kind: 'error' })
    expect(evalBarStateOf({ ...base, analysis: result() })).toEqual({
      kind: 'score',
      score: { kind: 'cp', cp: 34 },
      depth: 16,
    })
  })

  it('prefers the rules-based terminal result', () => {
    const terminal = { kind: 'checkmate', winner: 'b' } as const
    expect(evalBarStateOf({ ...base, terminal, analysis: result() })).toEqual({ kind: 'terminal', terminal })
  })
})

describe('EvalBar', () => {
  it('shows no fill and no number without an evaluation', () => {
    render(<EvalBar height={400} orientation="w" state={{ kind: 'pending' }} />)
    expect(screen.getByRole('img', { name: /no evaluation yet/i })).toBeInTheDocument()
    expect(fill()).toBeUndefined()
  })

  it('anchors White’s fill to the bottom for White orientation and to the top when flipped', () => {
    const state = { kind: 'score', score: { kind: 'cp', cp: 0 }, depth: 16 } as const
    const { unmount } = render(<EvalBar height={400} orientation="w" state={state} />)
    expect(fill()?.style.height).toBe('50%')
    expect(fill()?.style.bottom).toBe('0px')
    unmount()
    render(<EvalBar height={400} orientation="b" state={state} />)
    expect(fill()?.style.top).toBe('0px')
  })

  it('labels centipawn and mate scores from White’s perspective', () => {
    const { unmount } = render(
      <EvalBar height={400} orientation="w" state={{ kind: 'score', score: { kind: 'cp', cp: 34 }, depth: 18 }} />,
    )
    expect(screen.getByRole('img', { name: /depth 18/ })).toBeInTheDocument()
    expect(Number.parseFloat(fill()?.style.height ?? '0')).toBeGreaterThan(50)
    unmount()
    render(
      <EvalBar
        height={400}
        orientation="w"
        state={{ kind: 'score', score: { kind: 'mate', moves: 3, winner: 'b' }, depth: 20 }}
      />,
    )
    expect(screen.getByRole('img', { name: /black mates in 3/i })).toBeInTheDocument()
    expect(fill()?.style.height).toBe('0%')
  })

  it('shows the game result for checkmate', () => {
    render(<EvalBar height={400} orientation="w" state={{ kind: 'terminal', terminal: { kind: 'checkmate', winner: 'w' } }} />)
    expect(screen.getByRole('img', { name: /white has won/i })).toBeInTheDocument()
    expect(screen.getByText('1-0')).toBeInTheDocument()
  })
})

describe('EnginePanel', () => {
  function engineWith(state: Partial<EngineStore>) {
    const store = createEngineStore({
      createService: () => {
        throw new Error('not used')
      },
    })
    store.setState(state)
    return store
  }

  it('has no control that turns the engine off and offers Show Best Moves instead', () => {
    const store = engineWith({})
    const setShowBestMoves = vi.fn()
    store.setState({ setShowBestMoves })
    render(<EnginePanel engine={store} />)
    expect(screen.queryByRole('button', { name: /enable analysis|disable analysis/i })).toBeNull()
    expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show Best Moves' }))
    expect(setShowBestMoves).toHaveBeenCalledWith(false)
  })

  it('hides candidate lines but keeps the evaluation status when Show Best Moves is off', () => {
    const store = engineWith({ status: 'ready', analysis: result(), config: DEFAULT_ENGINE_CONFIG, showBestMoves: false })
    render(<EnginePanel engine={store} />)
    expect(screen.queryAllByTestId('candidate-line')).toHaveLength(0)
    expect(screen.getByText(/Best moves are hidden/)).toBeInTheDocument()
  })

  it('shows the build, threads, hash and real candidate lines', () => {
    const store = engineWith({
      status: 'ready',
      build: MT_BUILD,
      engineName: 'Stockfish 19 WASM Multithreaded',
      applied: { threads: 2, hashMb: 64, multiPv: 3 },
      analysis: result(),
      config: DEFAULT_ENGINE_CONFIG,
    })
    render(<EnginePanel engine={store} />)
    expect(screen.getByTestId('engine-build')).toHaveTextContent('Stockfish 19 Full, multi-threaded · 2 threads · 64 MB hash')
    const lines = screen.getAllByTestId('candidate-line')
    expect(lines).toHaveLength(1)
    expect(lines[0]).toHaveTextContent('+0.34')
    expect(lines[0]).toHaveTextContent('e4 e5')
  })

  it('shows the single-threaded notice', () => {
    const store = engineWith({
      status: 'ready',
      fallbackReason: 'This page is not cross-origin isolated.',
    })
    render(<EnginePanel engine={store} />)
    expect(screen.getByRole('note')).toHaveTextContent('Single-threaded mode: This page is not cross-origin isolated.')
  })

  it('shows engine errors with a working Retry button', () => {
    const store = engineWith({
      status: 'error',
      error: { code: 'LOAD_FAILED', message: 'Engine WASM is missing.' },
      fallbackReason: 'MT failed.',
    })
    const retry = vi.fn()
    store.setState({ retry })
    render(<EnginePanel engine={store} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Engine WASM is missing.')
    expect(screen.queryByRole('note')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledOnce()
  })
})
