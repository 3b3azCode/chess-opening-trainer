/**
 * Copies text with the async Clipboard API. Returns false instead of throwing
 * when the API is missing, permission is denied, or the page is not focused,
 * so callers can show a manual-copy fallback.
 */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || navigator.clipboard === undefined) return false
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
