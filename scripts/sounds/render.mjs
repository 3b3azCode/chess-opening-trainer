// Renders one sound design (see ./library.mjs) into samples: modal synthesis of each physical event,
// a few early reflections, gentle band limiting, a tight tail trim and loudness normalisation.
import {
  SAMPLE_RATE,
  biquad,
  contactPulse,
  dbToGain,
  earlyReflections,
  filter,
  gauss,
  noiseBurst,
  ringModes,
  rng,
  shortLoudness,
  truePeak,
} from './dsp.mjs'
import { BOARD, KNOCK, PIECE, THUMP, WOOD_BOARD, WOOD_CLICK, WOOD_PIECE } from './library.mjs'

/** Peak ceiling: no file reaches 0 dBFS, so the browser never clips when two sounds meet. */
export const CEILING_DBTP = -1

/** Reflections of a small room, all within 30 ms: body without any audible reverb. */
const ROOM = [
  [0.0067, 0.12],
  [0.0118, 0.085],
  [0.0179, 0.055],
  [0.0261, 0.032],
]

/** A per-render "performance": how this particular hit differs from the ideal one. */
function humanise(random, amount) {
  const g = () => gauss(random) * amount
  return {
    pitch: 1 + 0.022 * g(),
    jitter: () => 1 + 0.012 * g(),
    decay: () => 1 + 0.08 * g(),
    contact: 1 + 0.12 * g(),
    gain: dbToGain(0.6 * g()),
    felt: 1 + 0.25 * g(),
  }
}

const tune = (modes, pitch, perf) => modes.map(([f, a, t]) => [f * pitch * perf.jitter(), a, t * perf.decay()])

/**
 * A dense cloud of modes, the way real wood resonates: dozens of short, irregular resonances under a smooth
 * spectral envelope (a few broad body "formants"), instead of a handful of clean tones, which is what made
 * earlier hits sound like a xylophone or a synth. Damping follows a constant Q, so high modes die first.
 * The cloud depends only on its own seed: every variant of a sound shares one "piece", then varies its touch.
 */
function modeCloud({ seed, count, low, high, peaks, tilt, q, maxT60 = 0.12 }) {
  const random = rng(seed)
  const span = Math.log2(high / low)
  const modes = []
  for (let i = 0; i < count; i += 1) {
    const frequency = low * 2 ** (span * ((i + random()) / count))
    const octaves = Math.log2(frequency / 1000)
    let db = tilt * Math.max(0, octaves)
    for (const [center, gainDb, width] of peaks) db += gainDb * Math.exp(-0.5 * (Math.log2(frequency / center) / width) ** 2)
    // Rayleigh-distributed amplitudes: some modes strong, many weak, as measured on real struck objects.
    const rayleigh = Math.sqrt(-2 * Math.log(1 - random() * 0.999))
    const t60 = Math.min(maxT60, (2.2 * q * (0.8 + 0.4 * random())) / frequency)
    modes.push([frequency, dbToGain(db) * rayleigh, t60])
  }
  const norm = Math.sqrt(modes.reduce((sum, [, a]) => sum + a * a, 0))
  return modes.map(([f, a, t]) => [f, a / norm, t])
}

function renderEvent(out, event, random, perf) {
  const offset = Math.round(event.at * SAMPLE_RATE)
  const gain = (event.gain ?? 1) * perf.gain
  const pitch = (event.pitch ?? 1) * perf.pitch
  switch (event.kind) {
    case 'set': {
      if (event.model === 'felt') {
        // Round 1 model (felted piece), kept so the approved sounds can stay exactly as approved.
        const pulse = contactPulse((event.contact ?? 0.00036) * perf.contact)
        ringModes(pulse, tune(BOARD, pitch, perf), out, offset, gain)
        ringModes(pulse, tune(PIECE, pitch, perf), out, offset, gain * 1.25)
        ringModes(pulse, tune(THUMP, 1, perf), out, offset, gain * (event.thump ?? 1))
        noiseBurst(out, offset, { level: 0.16 * gain * perf.felt, tau: 0.0012, low: 900, high: 7500, random })
        break
      }
      // Hard wood on a wooden board: a short contact, the piece's own "tock" and the board's hollow body.
      const pulse = contactPulse((event.contact ?? 0.00022) * perf.contact)
      ringModes(pulse, tune(WOOD_BOARD, pitch, perf), out, offset, gain)
      ringModes(pulse, tune(WOOD_PIECE, pitch, perf), out, offset, gain * 0.9)
      ringModes(pulse, tune(THUMP, 1, perf), out, offset, gain * (event.thump ?? 1))
      noiseBurst(out, offset, { level: 0.09 * gain * perf.felt, tau: 0.0005, low: 1500, high: 9000, random })
      break
    }
    case 'tock': {
      // Hard piece on wood (or piece on piece): a very short contact rings a dense cloud of wooden modes.
      const pulse = contactPulse(event.contact * perf.contact)
      ringModes(pulse, tune(modeCloud(event.cloud), pitch, perf), out, offset, gain * 2.2)
      if (event.thump) ringModes(pulse, tune(THUMP, 1, perf), out, offset, gain * event.thump)
      const [level, tau, low, high] = event.noise
      noiseBurst(out, offset, { level: level * gain * perf.felt, tau, low, high, random })
      break
    }
    case 'click': {
      // Piece hitting piece: wood on wood with nothing soft between them.
      const pulse = contactPulse((event.contact ?? 0.00014) * perf.contact)
      ringModes(pulse, tune(WOOD_CLICK, pitch, perf), out, offset, gain)
      ringModes(pulse, tune(WOOD_BOARD, pitch, perf), out, offset, gain * 0.25)
      noiseBurst(out, offset, { level: 0.12 * gain, tau: 0.0005, low: 2000, high: 10000, random })
      break
    }
    case 'slide': {
      // A piece slid across the board: friction noise in short stick-slip grains, coloured by the board.
      const n = Math.round(event.duration * SAMPLE_RATE)
      const scrape = new Float64Array(n)
      const grain = biquad('lowpass', 90, 0.707)
      let g1 = 0, g2 = 0, h1 = 0, h2 = 0
      for (let i = 0; i < n; i += 1) {
        const x = random() * 2 - 1
        const y = grain.b0 * x + grain.b1 * g1 + grain.b2 * g2 - grain.a1 * h1 - grain.a2 * h2
        g2 = g1; g1 = x; h2 = h1; h1 = y
        const envelope = Math.sin((Math.PI * i) / n) ** 1.5
        scrape[i] = (random() * 2 - 1) * envelope * (0.35 + Math.min(1.6, Math.abs(y) * 9))
      }
      filter(scrape, biquad('highpass', 700, 0.707))
      filter(scrape, biquad('bandpass', event.center ?? 2300, 0.8))
      filter(scrape, biquad('lowpass', 7000, 0.707))
      for (let i = 0; i < n && offset + i < out.length; i += 1) out[offset + i] += gain * 0.5 * scrape[i]
      ringModes(scrape, tune(WOOD_BOARD, pitch, perf), out, offset, gain * 0.004)
      break
    }
    case 'bar': {
      const pulse = contactPulse(event.contact ?? 0.0008)
      const modes = event.partials.map(([ratio, amplitude, t60]) => [event.pitch * ratio, amplitude, event.t60 * t60])
      ringModes(pulse, modes, out, offset, gain)
      noiseBurst(out, offset, { level: 0.012 * gain, tau: 0.001, low: 800, high: 4000, random })
      break
    }
    case 'knock': {
      const pulse = contactPulse((event.contact ?? 0.0012) * perf.contact)
      ringModes(pulse, tune(KNOCK, pitch, perf), out, offset, gain)
      ringModes(pulse, tune(THUMP, pitch, perf), out, offset, gain * 0.8)
      noiseBurst(out, offset, { level: 0.04 * gain, tau: 0.0012, low: 300, high: 2500, random })
      break
    }
    default:
      throw new Error(`Unknown event ${event.kind}`)
  }
}

/** Renders one design to normalised samples, with measurements. */
export function renderDesign(design, target, highpass = 70) {
  const random = rng(design.seed)
  const perf = humanise(random, design.vary ?? 0)
  const last = Math.max(...design.events.map((event) => event.at))
  const out = new Float64Array(Math.ceil((last + 0.8) * SAMPLE_RATE))
  for (const event of design.events) renderEvent(out, event, random, perf)

  earlyReflections(out, ROOM)
  // Nothing below 70 Hz by default (no boom on laptop or phone speakers), and a soft top so no edge sounds digital.
  filter(out, biquad('highpass', highpass, 0.707))
  filter(out, biquad('highpass', highpass, 0.707))
  filter(out, biquad('lowpass', 13000, 0.707))

  // Trim: end 4 ms after the sound has fallen 60 dB below its peak, with a 12 ms raised-cosine fade.
  let peak = 0
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  const floor = peak * 1e-3
  let end = out.length - 1
  while (end > 0 && Math.abs(out[end]) < floor) end -= 1
  end = Math.min(out.length, end + Math.round(0.004 * SAMPLE_RATE))
  const trimmed = out.slice(0, end)
  const fade = Math.min(trimmed.length, Math.round(0.012 * SAMPLE_RATE))
  for (let i = 0; i < fade; i += 1) {
    trimmed[trimmed.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade)
  }

  // Loudness normalisation, then the true-peak ceiling (a sound that would exceed it is turned down and flagged).
  const measured = shortLoudness(trimmed)
  let gain = dbToGain(target - measured)
  for (let i = 0; i < trimmed.length; i += 1) trimmed[i] *= gain
  let tp = truePeak(trimmed)
  let limited = false
  if (tp > CEILING_DBTP) {
    const down = dbToGain(CEILING_DBTP - tp - 0.05)
    for (let i = 0; i < trimmed.length; i += 1) trimmed[i] *= down
    gain *= down
    limited = true
    tp = truePeak(trimmed)
  }
  return { samples: trimmed, loudness: shortLoudness(trimmed), truePeak: tp, limited }
}
