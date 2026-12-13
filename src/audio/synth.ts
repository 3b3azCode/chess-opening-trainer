import type { SoundName } from './move-sounds'
import { renderSound } from './wood'

let context: AudioContext | null = null
const buffers = new Map<SoundName, AudioBuffer>()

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

function bufferFor(ctx: AudioContext, name: SoundName): AudioBuffer {
  const known = buffers.get(name)
  if (known !== undefined) return known
  const samples = renderSound(name, ctx.sampleRate)
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
  buffer.copyToChannel(samples, 0)
  buffers.set(name, buffer)
  return buffer
}

/** Plays a sound. Does nothing where Web Audio is unavailable (tests, old browsers). */
export function playSound(name: SoundName, volume = 0.8): void {
  const ctx = getContext()
  if (ctx === null) return
  // Browsers start contexts suspended until a user gesture; moves come from gestures.
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
  const source = ctx.createBufferSource()
  source.buffer = bufferFor(ctx, name)
  const out = ctx.createGain()
  out.gain.value = volume
  source.connect(out).connect(ctx.destination)
  source.start()
}
