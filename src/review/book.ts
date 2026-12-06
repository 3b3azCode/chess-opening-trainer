import { loadClassifier } from '@/openings/classification/classifier'
import { openingPositionKey } from '@/openings/position-key'

/** Opening-book lookup backed by the bundled opening dataset (null when it cannot be loaded). */
export async function loadBookLookup(): Promise<((fen: string) => boolean) | null> {
  const classifier = await loadClassifier()
  return (fen: string) => {
    const key = openingPositionKey(fen)
    return key !== null && classifier.lookup(key) !== null
  }
}
