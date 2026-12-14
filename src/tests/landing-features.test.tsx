/** Landing page L3: the feature sections and the data behind their demos. */
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Chess } from 'chess.js'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildFrames } from '@/features/landing/demo/demo-line'
import { HERO_LINE, LEARN_LINE, LIBRARY_LINES, PRACTICE_BASE, PRACTICE_RIGHT, PRACTICE_WRONG, REVIEW_MOMENTS } from '@/features/landing/demo/lines'
import { OPERA_ACCURACY, OPERA_EVALS, OPERA_MOVES } from '@/features/landing/demo/opera-review'
import { FeaturesSection } from '@/features/landing/sections/FeaturesSection'
import { useLocaleStore } from '@/i18n'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'
import { getRepertoire } from '@/openings/repertoire.registry'
import { PLAY_LEVELS } from '@/play/play.levels'

const f = en.landing.features

function uciPath(sans: readonly string[]): string[] {
  const chess = new Chess()
  return sans.map((san) => {
    const move = chess.move(san)
    return move.from + move.to + (move.promotion ?? '')
  })
}

function renderFeatures() {
  return render(
    <MemoryRouter>
      <FeaturesSection />
    </MemoryRouter>,
  )
}

beforeEach(() => useLocaleStore.setState({ locale: 'en' }))
afterEach(() => useLocaleStore.setState({ locale: 'en' }))

describe('landing demo data', () => {
  it('library, learn and practice lines are real repertoire paths', () => {
    const repertoire = getRepertoire('italian-game')!
    for (const [id, sans] of Object.entries(LIBRARY_LINES)) {
      expect(repertoire.findLineForPath(uciPath(sans)), id).not.toBeNull()
    }
    expect(repertoire.findLineForPath(uciPath(LEARN_LINE))).not.toBeNull()
    expect(repertoire.findLineForPath(uciPath([...PRACTICE_BASE, PRACTICE_RIGHT]))).not.toBeNull()
    // The wrong try is legal (a playable move), just not the line move.
    expect(repertoire.findLineForPath(uciPath([...PRACTICE_BASE, PRACTICE_WRONG]))).toBeNull()
    expect(HERO_LINE.slice(0, PRACTICE_BASE.length)).toEqual(PRACTICE_BASE)
  })

  it('the recorded Opera Game review is consistent', () => {
    const frames = buildFrames(OPERA_MOVES.map(([san]) => san))
    expect(frames).toHaveLength(OPERA_MOVES.length + 1)
    expect(OPERA_EVALS).toHaveLength(OPERA_MOVES.length + 1)
    expect(new Chess(frames.at(-1)!.fen).isCheckmate()).toBe(true)
    // Every recorded best move is legal in the position before the move.
    OPERA_MOVES.forEach(([, , best], i) => expect(() => new Chess(frames[i]!.fen).move(best), `ply ${i + 1}`).not.toThrow())
    for (const ply of REVIEW_MOMENTS) expect(ply).toBeLessThanOrEqual(OPERA_MOVES.length)
    expect(OPERA_ACCURACY.w).toBeGreaterThan(OPERA_ACCURACY.b)
  })

  it('every learn step has a note in both languages', () => {
    expect(f.learn.steps).toHaveLength(ar.landing.features.learn.steps.length)
    expect(f.progress.days).toHaveLength(7)
    expect(ar.landing.features.progress.days).toHaveLength(7)
  })
})

describe('FeaturesSection', () => {
  it('the feature list links to every section and moves focus there', () => {
    renderFeatures()
    const links = within(screen.getByRole('navigation', { name: f.index })).getAllByRole('link')
    expect(links).toHaveLength(7)
    for (const link of links) expect(document.getElementById(link.getAttribute('href')!.slice(1)), link.textContent!).not.toBeNull()
    const target = document.getElementById('part-review')!
    target.scrollIntoView = () => undefined
    fireEvent.click(links[4]!)
    expect(target).toHaveFocus()
  })

  it('renders the features anchor and all seven sections in order', () => {
    renderFeatures()
    const section = document.getElementById('features')!
    expect(section).toHaveAttribute('tabindex', '-1')
    const headings = within(section).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual([f.library.title, f.learn.title, f.practice.title, f.play.title, f.review.title, f.progress.title, f.sync.title])
  })

  it('library cards switch the shown line', () => {
    renderFeatures()
    const card = screen.getByRole('button', { name: new RegExp(f.library.lines.friedLiver) })
    fireEvent.click(card)
    expect(card).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('img', { name: f.library.boardLabel(f.library.lines.friedLiver) })).toBeInTheDocument()
  })

  it('learn steps open their note on click', () => {
    renderFeatures()
    const step = screen.getByText('5. exd5').closest('button')!
    fireEvent.click(step)
    expect(step).toHaveAttribute('aria-current', 'step')
  })

  it('practice mode chips show the real mode descriptions', () => {
    renderFeatures()
    fireEvent.click(screen.getByRole('button', { name: en.training.modes.drill }))
    expect(screen.getByText(en.training.modeDescriptions.drill)).toBeInTheDocument()
  })

  it('play lists the five real levels with their rating labels', () => {
    renderFeatures()
    const list = screen.getByRole('list', { name: en.play.setup.levelLabel })
    expect(within(list).getAllByRole('button')).toHaveLength(PLAY_LEVELS.length)
    expect(within(list).getByText(en.play.setup.rating.full)).toBeInTheDocument()
    expect(within(list).getByText(en.play.setup.rating.calibrated(1400))).toBeInTheDocument()
  })

  it('review moments drive the board label and show the best move', () => {
    renderFeatures()
    const [, category, best] = OPERA_MOVES[11]!
    const moment = screen.getByRole('button', { name: f.review.moveLabel('6… Nf6', en.review.summary.categories[category as keyof typeof en.review.summary.categories]) })
    act(() => moment.click())
    expect(moment).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('img', { name: f.review.boardLabel('6… Nf6') })).toBeInTheDocument()
    expect(screen.getByText(en.review.moves.bestWas(best))).toBeInTheDocument()
  })

  it('progress numbers are labelled as demonstration data', () => {
    renderFeatures()
    expect(screen.getByText(f.demoData)).toBeInTheDocument()
  })

  it('renders in Arabic with LTR boards and notation', () => {
    useLocaleStore.setState({ locale: 'ar' })
    renderFeatures()
    expect(screen.getByRole('heading', { level: 2, name: ar.landing.features.title })).toBeInTheDocument()
    for (const board of screen.getAllByRole('img', { name: /./ }).filter((el) => el.tagName === 'DIV' && el.getAttribute('dir') !== null)) {
      expect(board).toHaveAttribute('dir', 'ltr')
    }
    expect(screen.getByText('5. exd5').closest('bdi')).toHaveAttribute('dir', 'ltr')
  })
})
