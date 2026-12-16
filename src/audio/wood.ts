/** The sounds this synthesizer can make: the fallback when a sound file cannot be loaded (see synth.ts). */
export type SynthSound = 'move' | 'capture' | 'castle' | 'check' | 'game-end'

/**
 * Fallback sounds (the app's sounds before the generated files, see synth.ts), computed as samples: no audio files, so no licensing questions and
 * nothing to download. A struck piece of wood rings in a few unrelated pitches that die within
 * hundredths of a second, so each knock is a sum of such modes plus the tiny tap of the contact.
 * Nothing glides in pitch: that is what makes a knock sound electronic.
 */

/** [frequency in Hz, level, decay time in s] */
type Mode = readonly [number, number, number]

/** A felted piece set down on the board. */
const BOARD: readonly Mode[] = [
  [212, 0.55, 0.03],
  [388, 0.9, 0.024],
  [617, 0.75, 0.018],
  [1043, 0.5, 0.012],
  [1690, 0.26, 0.007],
  [2710, 0.1, 0.004],
]

/** Piece against piece: smaller and harder, so higher and shorter. */
const PIECE: readonly Mode[] = [
  [905, 0.6, 0.014],
  [1480, 0.75, 0.011],
  [2330, 0.5, 0.008],
  [3620, 0.22, 0.005],
]

/** A soft wooden bar (marimba tuning: 1 : 4 : 10) for check and the end of the game. */
const bar = (pitch: number): readonly Mode[] => [
  [pitch, 1, 0.13],
  [pitch * 4, 0.16, 0.035],
  [pitch * 10, 0.04, 0.01],
]

interface Strike {
  at: number
  modes: readonly Mode[]
  gain: number
  /** Level of the contact tap (0 = none). */
  tap: number
}

const set = (at: number, gain = 1): Strike => ({ at, modes: BOARD, gain, tap: 0.3 })

const SOUNDS: Record<SynthSound, { seconds: number; peak: number; strikes: readonly Strike[] }> = {
  move: { seconds: 0.25, peak: 0.7, strikes: [set(0)] },
  // The taken piece is knocked first, then the new one lands.
  capture: { seconds: 0.32, peak: 0.85, strikes: [{ at: 0, modes: PIECE, gain: 0.85, tap: 0.45 }, set(0.052, 1.1)] },
  castle: { seconds: 0.4, peak: 0.7, strikes: [set(0), set(0.13, 0.85)] },
  check: { seconds: 0.7, peak: 0.75, strikes: [set(0), { at: 0.045, modes: bar(784), gain: 0.5, tap: 0 }] },
  'game-end': {
    seconds: 1,
    peak: 0.75,
    strikes: [set(0), { at: 0.1, modes: bar(523.25), gain: 0.6, tap: 0 }, { at: 0.26, modes: bar(392), gain: 0.65, tap: 0 }],
  },
}

/** First reflections of a small room [delay in s, level]: keeps the knock from sounding dry. */
const ROOM: readonly (readonly [number, number])[] = [
  [0.0113, 0.16],
  [0.0197, 0.1],
  [0.0311, 0.06],
]

/** The samples (-1 to 1) of a sound. Deterministic: the same input gives the same samples. */
export function renderSound(name: SynthSound, sampleRate: number): Float32Array<ArrayBuffer> {
  const { seconds, peak, strikes } = SOUNDS[name]
  const length = Math.ceil(seconds * sampleRate)
  const dry = new Float32Array(length)
  let seed = 7
  const noise = (): number => {
    seed = (seed * 16807) % 2147483647
    return (seed / 2147483647) * 2 - 1
  }
  for (const { at, modes, gain, tap } of strikes) {
    const start = Math.round(at * sampleRate)
    let soft = 0
    // Low-pass of the tap at about 3 kHz: a touch, not a hiss.
    const smooth = 1 - Math.exp((-2 * Math.PI * 3000) / sampleRate)
    for (let i = start; i < length; i += 1) {
      const t = (i - start) / sampleRate
      // The contact itself takes about a millisecond, so nothing starts with a digital click.
      const attack = t < 0.0012 ? Math.sin((t / 0.0012) * (Math.PI / 2)) : 1
      let value = 0
      for (const [frequency, level, decay] of modes) value += level * Math.exp(-t / decay) * Math.sin(2 * Math.PI * frequency * t)
      if (tap > 0 && t < 0.03) {
        soft += smooth * (noise() - soft)
        value += tap * 2.5 * Math.exp(-t / 0.0035) * soft
      }
      dry[i] = (dry[i] ?? 0) + gain * attack * value
    }
  }
  const out = new Float32Array(length)
  let top = 0
  const fade = Math.round(0.02 * sampleRate)
  for (let i = 0; i < length; i += 1) {
    let value = dry[i] ?? 0
    for (const [delay, level] of ROOM) value += level * (dry[i - Math.round(delay * sampleRate)] ?? 0)
    value *= Math.min(1, (length - 1 - i) / fade)
    out[i] = value
    top = Math.max(top, Math.abs(value))
  }
  for (let i = 0; i < length; i += 1) out[i] = ((out[i] ?? 0) / top) * peak
  return out
}
