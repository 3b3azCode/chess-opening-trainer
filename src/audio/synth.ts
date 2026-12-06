import type { SoundName } from './move-sounds'

/**
 * Original piece sounds, synthesized with the Web Audio API: no audio files, so no
 * licensing questions and nothing to download. A short filtered noise burst gives the
 * "wood" click; a decaying low tone gives the body.
 */

let context: AudioContext | null = null
let noise: AudioBuffer | null = null

function getContext(): AudioContext | null {
  if (context !== null) return context
  const Ctor = typeof window === 'undefined' ? undefined : window.AudioContext
  if (Ctor === undefined) return null
  try {
    context = new Ctor()
  } catch {
    return null
  }
  return context
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise !== null) return noise
  const length = Math.floor(ctx.sampleRate * 0.25)
  noise = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1
  return noise
}

interface Knock {
  /** Body tone start frequency (Hz); it drops by a third during the knock. */
  pitch: number
  /** Click band centre (Hz). */
  click: number
  gain: number
  /** Decay time (s). */
  decay: number
}

function knock(ctx: AudioContext, out: AudioNode, at: number, { pitch, click, gain, decay }: Knock): void {
  const body = ctx.createOscillator()
  body.type = 'sine'
  body.frequency.setValueAtTime(pitch, at)
  body.frequency.exponentialRampToValueAtTime(pitch * 0.66, at + decay)
  const bodyGain = ctx.createGain()
  bodyGain.gain.setValueAtTime(0.0001, at)
  bodyGain.gain.exponentialRampToValueAtTime(gain, at + 0.004)
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, at + decay)
  body.connect(bodyGain).connect(out)
  body.start(at)
  body.stop(at + decay + 0.02)

  const snap = ctx.createBufferSource()
  snap.buffer = noiseBuffer(ctx)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = click
  band.Q.value = 1.4
  const snapGain = ctx.createGain()
  snapGain.gain.setValueAtTime(gain * 0.9, at)
  snapGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.035)
  snap.connect(band).connect(snapGain).connect(out)
  snap.start(at)
  snap.stop(at + 0.05)
}

function tone(ctx: AudioContext, out: AudioNode, at: number, frequency: number, duration: number, gain: number): void {
  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  osc.frequency.value = frequency
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(gain, at + 0.01)
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + duration + 0.02)
}

const MOVE: Knock = { pitch: 420, click: 1800, gain: 0.5, decay: 0.07 }

/** Plays a sound. Does nothing where Web Audio is unavailable (tests, old browsers). */
export function playSound(name: SoundName, volume = 0.7): void {
  const ctx = getContext()
  if (ctx === null) return
  // Browsers start contexts suspended until a user gesture; moves come from gestures.
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
  const out = ctx.createGain()
  out.gain.value = volume
  out.connect(ctx.destination)
  const now = ctx.currentTime + 0.005
  switch (name) {
    case 'move':
      knock(ctx, out, now, MOVE)
      break
    case 'capture':
      knock(ctx, out, now, { pitch: 300, click: 1200, gain: 0.75, decay: 0.11 })
      knock(ctx, out, now + 0.018, { pitch: 520, click: 2600, gain: 0.35, decay: 0.05 })
      break
    case 'castle':
      knock(ctx, out, now, MOVE)
      knock(ctx, out, now + 0.09, { ...MOVE, pitch: 380 })
      break
    case 'check':
      knock(ctx, out, now, MOVE)
      tone(ctx, out, now + 0.03, 880, 0.16, 0.12)
      break
    case 'game-end':
      knock(ctx, out, now, MOVE)
      tone(ctx, out, now + 0.05, 523.25, 0.25, 0.12)
      tone(ctx, out, now + 0.2, 659.25, 0.35, 0.12)
      break
  }
}
