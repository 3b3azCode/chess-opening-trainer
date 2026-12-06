/**
 * Bidirectional text helpers. In right-to-left text, move sequences such as "1.e4 e5 3.Bc4"
 * get reordered by the Unicode bidi algorithm ("3.Bc4.1"). Wrapping each Latin run in
 * LEFT-TO-RIGHT ISOLATE … POP DIRECTIONAL ISOLATE keeps it intact and readable.
 */
const LRI = '⁦'
const PDI = '⁩'

/** Isolates one value as left-to-right. */
export function ltr(text: string): string {
  return `${LRI}${text}${PDI}`
}

/** A Latin run: letters, digits and move punctuation (incl. ?! annotations), with single inner spaces. */
const LATIN_RUN = /[A-Za-z0-9](?:[A-Za-z0-9.+#=\-…/'?!]|\s(?=[A-Za-z0-9]))*/g

/** Isolates every Latin run (SAN, move numbers, ECO codes, engine names) in Arabic text. */
export function isolateLatin(text: string): string {
  return text.replace(LATIN_RUN, (run) => ltr(run))
}
