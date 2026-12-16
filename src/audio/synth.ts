import type { SoundName } from './move-sounds'
import { SOUND_FILES, SYNTH_FALLBACK, soundUrl } from './sound-files'
import { renderSound } from './wood'
import type { SynthSound } from './wood'

/**
 * Plays the app's sounds from the generated files (src/audio/sound-files.ts).
 * - No latency: every file is fetched and decoded ahead of time (preloadSounds) into an AudioBuffer. Decoding uses
 *   an OfflineAudioContext, which needs no user gesture, so preloading never trips the browser's autoplay rules.
 * - The live AudioContext is created on the first sound (moves come from gestures) and resumed if suspended.
 * - No pile-up: a new sound fades the previous one out in 8 ms (fast navigation, an answer right after a move).
 * - If a file is not decoded yet, or could not be loaded, the older synthesized sound plays instead (wood.ts).
 */

/** Files are normalised in loudness and peak below -1 dBTP; 1.0 plays them as approved, without clipping. */
const FILE_VOLUME = 1
/** The synthesized fallback keeps its earlier level. */
const SYNTH_VOLUME = 0.8
const CUT_SECONDS = 0.008

let context: AudioContext | null = null
const decoded = new Map<string, AudioBuffer>()
const synthBuffers = new Map<SynthSound, AudioBuffer>()
const lastTake = new Map<SoundName, string>()
let preloading: Promise<void> | null = null
let current: { source: AudioBufferSourceNode; gain: GainNode } | null = null

function getContext(): AudioContext | null {
  if (context !== null) return context
  const Ctor = typeof window === 'undefined' ? undefined : window.AudioContext
  if (Ctor === undefined) return null
  try {
    context = new Ctor({ latencyHint: 'interactive' })
  } catch {
    return null
  }
  return context
}

/** A context for decoding only: never plays, so it may exist before any user gesture. */
function decoder(): BaseAudioContext | null {
  if (typeof window === 'undefined') return null
  if (window.OfflineAudioContext !== undefined) {
    try {
      return new window.OfflineAudioContext(1, 1, 48000)
    } catch {
      // Fall through to the live context.
    }
  }
  return context
}

/**
 * Fetches and decodes every sound file once. Safe to call often; does nothing without Web Audio (tests, old
 * browsers). A file that fails is skipped: its sound uses the synthesized fallback.
 */
export function preloadSounds(): Promise<void> {
  if (preloading !== null) return preloading
  const ctx = decoder()
  if (ctx === null || typeof fetch === 'undefined') return Promise.resolve()
  const files = [...new Set(Object.values(SOUND_FILES).flat())]
  preloading = Promise.all(
    files.map(async (file) => {
      try {
        const response = await fetch(soundUrl(file))
        if (!response.ok) return
        decoded.set(file, await ctx.decodeAudioData(await response.arrayBuffer()))
      } catch {
        // Missing or undecodable file: the fallback covers it.
      }
    }),
  ).then(() => undefined)
  return preloading
}

/** One of the sound's takes, never the same as last time (when it has more than one). */
function pickTake(name: SoundName): AudioBuffer | null {
  const takes = SOUND_FILES[name].filter((file) => decoded.has(file))
  if (takes.length === 0) return null
  const last = lastTake.get(name)
  const pool = takes.length > 1 ? takes.filter((file) => file !== last) : takes
  const file = pool[Math.floor(Math.random() * pool.length)] ?? takes[0]!
  lastTake.set(name, file)
  return decoded.get(file) ?? null
}

function synthBuffer(ctx: AudioContext, name: SynthSound): AudioBuffer {
  const known = synthBuffers.get(name)
  if (known !== undefined) return known
  const samples = renderSound(name, ctx.sampleRate)
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
  buffer.copyToChannel(samples, 0)
  synthBuffers.set(name, buffer)
  return buffer
}

/** Plays a sound. Does nothing where Web Audio is unavailable (tests, old browsers). */
export function playSound(name: SoundName): void {
  const ctx = getContext()
  if (ctx === null) return
  // Browsers start contexts suspended until a user gesture; moves come from gestures.
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
  void preloadSounds()

  let buffer = pickTake(name)
  let volume = FILE_VOLUME
  if (buffer === null) {
    const fallback = SYNTH_FALLBACK[name]
    if (fallback === null) return
    buffer = synthBuffer(ctx, fallback)
    volume = SYNTH_VOLUME
  }

  const now = ctx.currentTime
  if (current !== null) {
    const previous = current
    previous.gain.gain.cancelScheduledValues(now)
    previous.gain.gain.setValueAtTime(previous.gain.gain.value, now)
    previous.gain.gain.linearRampToValueAtTime(0, now + CUT_SECONDS)
    try {
      previous.source.stop(now + CUT_SECONDS + 0.002)
    } catch {
      // Already stopped.
    }
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const gain = ctx.createGain()
  gain.gain.value = volume
  source.connect(gain).connect(ctx.destination)
  source.start(now)
  const voice = { source, gain }
  current = voice
  source.onended = () => {
    if (current === voice) current = null
    source.disconnect()
    gain.disconnect()
  }
}
