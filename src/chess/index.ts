export { ChessService } from './chess.service'
export { errorMessage, fail, ok } from './chess.types'
export type {
  CapturedPieces,
  ChessError,
  ChessErrorCode,
  ChessResult,
  Color,
  DrawReason,
  GameSnapshot,
  GameStatus,
  LegalMove,
  MoveInput,
  MoveRecord,
  PieceSymbol,
  PositionStatus,
  PromotionPiece,
  Square,
} from './chess.types'
export { parseUci, previewMove, sanToUci, toUci, uciLineToSan, uciToSan } from './notation.utils'
export type { MovePreview, UciLineConversion } from './notation.utils'
export {
  PIECE_VALUES,
  STARTING_FEN,
  countLegalMoves,
  findKingSquare,
  isPromotionPiece,
  isSquare,
  materialBalance,
  normalizeFen,
  parseFenFields,
} from './position.utils'