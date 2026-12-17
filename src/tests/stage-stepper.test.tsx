import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { StageStepper } from '@/components/training/StageStepper'
import { stageOfMode } from '@/training/stages'

describe('learning stages', () => {
  it('maps training modes to stages: Learn mode is Train, drill and guided are Practice, review is none', () => {
    expect(stageOfMode('learn')).toBe('train')
    expect(stageOfMode('drill')).toBe('practice')
    expect(stageOfMode('guided')).toBe('practice')
    expect(stageOfMode('review')).toBeNull()
  })

  it('shows Learn, Train and Practice in order, the current one as the step and the others as links', () => {
    render(
      <MemoryRouter>
        <StageStepper current="train" links={{ learn: '/openings/x/explore', train: '/learn?x', practice: '/practice?x' }} done={{ train: true }} />
      </MemoryRouter>,
    )
    const nav = screen.getByRole('navigation', { name: 'Learning stages' })
    const items = within(nav).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['Learn', 'Train', 'Practice'])
    // The current stage is not a link.
    expect(within(items[1]!).queryByRole('link')).toBeNull()
    expect(within(nav).getByText('Train').closest('[aria-current="step"]')).not.toBeNull()
    expect(within(nav).getByRole('link', { name: 'Learn' })).toHaveAttribute('href', '/openings/x/explore')
    expect(within(nav).getByRole('link', { name: 'Practice' })).toHaveAttribute('href', '/practice?x')
    // Only real completion shows a check.
    expect(nav.querySelector('[data-stage="train"]')).toHaveAttribute('data-done', 'true')
    expect(nav.querySelector('[data-stage="practice"]')).not.toHaveAttribute('data-done')
  })
})
