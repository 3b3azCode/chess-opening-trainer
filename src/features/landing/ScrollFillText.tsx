import { Fragment } from 'react'
import type { CSSProperties } from 'react'

/**
 * Large text whose words light up in reading order while it scrolls into view. CSS only
 * (`.land-fill`): browsers without scroll timelines, and reduced motion, show it fully lit.
 */
export function ScrollFillText({ text }: { text: string }) {
  const words = text.split(' ')
  return (
    <span className="land-fill" style={{ '--n': words.length } as CSSProperties}>
      {words.map((word, i) => (
        // The spaces stay outside the word spans, so the sentence reads as one text.
        <Fragment key={`${word}-${i}`}>
          {i > 0 && ' '}
          <span style={{ '--i': i } as CSSProperties}>{word}</span>
        </Fragment>
      ))}
    </span>
  )
}
