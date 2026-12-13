import { useRef } from 'react'
import type { CSSProperties } from 'react'
import { useI18n } from '@/i18n'
import { pieceAssetUrl } from '@/themes'
import type { PieceCode, PieceTheme } from '@/themes'
import { pieceLabel } from './pieceLabel'
import { usePieceSource } from './usePieceSource'

interface PieceImageProps {
  code: PieceCode
  theme: PieceTheme
  /** Empty string marks the image as decorative (e.g. inside a labeled button). */
  alt?: string
  className?: string
  style?: CSSProperties
}

/** The one way to render a piece image: always resolved through the piece theme. */
export function PieceImage({ code, theme, alt, className, style }: PieceImageProps) {
  const { m } = useI18n()
  const ref = useRef<HTMLImageElement>(null)
  const src = usePieceSource(ref, pieceAssetUrl(theme, code))
  return (
    <img
      ref={ref}
      src={src}
      alt={alt ?? pieceLabel(code, m)}
      draggable={false}
      className={className}
      style={{ display: 'block', width: '100%', height: '100%', userSelect: 'none', ...style }}
    />
  )
}
