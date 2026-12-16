// Small DSP toolkit for the procedural sound library (scripts/generate-sounds.mjs).
// Everything is deterministic: the same seeds give the same samples, so the exported files are reproducible.

export const SAMPLE_RATE = 48000

/** Seeded PRNG (mulberry32), returns floats in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Approximately Gaussian random value (sum of uniforms), mean 0, sd about 1. */
export function gauss(random) {
  return (random() + random() + random() + random() - 2) * 1.7320508
}

export const dbToGain = (db) => 10 ** (db / 20)
export const gainToDb = (gain) => 20 * Math.log10(Math.max(gain, 1e-12))

/** RBJ cookbook biquad coefficients. */
export function biquad(type, frequency, q, fs = SAMPLE_RATE, gainDb = 0) {
  const w = (2 * Math.PI * frequency) / fs
  const cos = Math.cos(w)
  const alpha = Math.sin(w) / (2 * q)
  const A = 10 ** (gainDb / 40)
  let b0, b1, b2, a0, a1, a2
  switch (type) {
    case 'lowpass':
      ;[b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
      ;[a0, a1, a2] = [1 + alpha, -2 * cos, 1 - alpha]
      break
    case 'highpass':
      ;[b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2]
      ;[a0, a1, a2] = [1 + alpha, -2 * cos, 1 - alpha]
      break
    case 'bandpass':
      ;[b0, b1, b2] = [alpha, 0, -alpha]
      ;[a0, a1, a2] = [1 + alpha, -2 * cos, 1 - alpha]
      break
    case 'highshelf': {
      const s = 2 * Math.sqrt(A) * alpha
      b0 = A * (A + 1 + (A - 1) * cos + s)
      b1 = -2 * A * (A - 1 + (A + 1) * cos)
      b2 = A * (A + 1 + (A - 1) * cos - s)
      a0 = A + 1 - (A - 1) * cos + s
      a1 = 2 * (A - 1 - (A + 1) * cos)
      a2 = A + 1 - (A - 1) * cos - s
      break
    }
    default:
      throw new Error(`Unknown filter ${type}`)
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 }
}

/** Runs a biquad over a buffer in place. */
export function filter(buffer, c) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < buffer.length; i += 1) {
    const x = buffer[i]
    const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    buffer[i] = y
  }
  return buffer
}

/**
 * Contact force of a hit: a half-sine to the power 1.5 (Hertzian contact), normalised to unit area so a
 * very short contact behaves like an impulse. A longer contact (felt, a soft mallet) passes fewer highs:
 * that is the only "tone control" of a hit, so nothing sounds filtered.
 */
export function contactPulse(seconds, fs = SAMPLE_RATE) {
  const n = Math.max(2, Math.round(seconds * fs))
  const pulse = new Float64Array(n)
  let sum = 0
  for (let i = 0; i < n; i += 1) {
    pulse[i] = Math.sin((Math.PI * (i + 0.5)) / n) ** 1.5
    sum += pulse[i]
  }
  for (let i = 0; i < n; i += 1) pulse[i] /= sum
  return pulse
}

/**
 * Modal synthesis: each mode is a two-pole resonator [frequency Hz, amplitude, T60 s] driven by the excitation.
 * The input is scaled by sin(w) so a unit impulse rings at exactly `amplitude`.
 */
export function ringModes(excitation, modes, out, offset, gain = 1, fs = SAMPLE_RATE) {
  for (const [frequency, amplitude, t60] of modes) {
    if (frequency >= fs * 0.45) continue
    const w = (2 * Math.PI * frequency) / fs
    const r = 10 ** (-3 / (t60 * fs))
    const a1 = 2 * r * Math.cos(w)
    const a2 = -r * r
    const b = gain * amplitude * Math.sin(w)
    const length = Math.min(out.length - offset, Math.ceil(t60 * 1.2 * fs) + excitation.length)
    let y1 = 0, y2 = 0
    for (let i = 0; i < length; i += 1) {
      const x = i < excitation.length ? excitation[i] : 0
      const y = b * x + a1 * y1 + a2 * y2
      y2 = y1; y1 = y
      out[offset + i] += y
    }
  }
}

/** A short burst of filtered noise (the grain of the contact), added at `offset`. */
export function noiseBurst(out, offset, { level, tau, low, high, random, fs = SAMPLE_RATE }) {
  const n = Math.min(out.length - offset, Math.ceil(tau * 7 * fs))
  const burst = new Float64Array(n)
  for (let i = 0; i < n; i += 1) burst[i] = (random() * 2 - 1) * Math.exp(-i / (tau * fs))
  // Raised attack of 0.3 ms: the noise never starts with a step.
  const attack = Math.round(0.0003 * fs)
  for (let i = 0; i < Math.min(attack, n); i += 1) burst[i] *= Math.sin(((i + 0.5) / attack) * (Math.PI / 2))
  if (low) filter(burst, biquad('highpass', low, 0.707, fs))
  if (high) filter(burst, biquad('lowpass', high, 0.707, fs))
  for (let i = 0; i < n; i += 1) out[offset + i] += level * burst[i]
}

/** Early reflections of a small room, each darker than the direct sound. No reverb tail. */
export function earlyReflections(buffer, taps, fs = SAMPLE_RATE) {
  const dry = Float64Array.from(buffer)
  const smooth = 1 - Math.exp((-2 * Math.PI * 3500) / fs)
  for (const [delay, level] of taps) {
    const d = Math.round(delay * fs)
    let lp = 0
    for (let i = d; i < buffer.length; i += 1) {
      lp += smooth * (dry[i - d] - lp)
      buffer[i] += level * lp
    }
  }
  return buffer
}

/** ITU-R BS.1770 K-weighting (pre-filter shelf + RLB high-pass), 48 kHz coefficients. */
function kWeighted(samples) {
  const out = Float64Array.from(samples)
  filter(out, { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 })
  filter(out, { b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.99007225036621 })
  return out
}

/**
 * Loudness of a short effect: the loudest 100 ms window of the K-weighted signal, in LUFS units.
 * BS.1770's gated "integrated" loudness needs 400 ms blocks and is meaningless for a 150 ms knock;
 * a short window follows how loud a transient is perceived.
 */
export function shortLoudness(samples, fs = SAMPLE_RATE, window = 0.1) {
  const k = kWeighted(samples)
  const n = Math.round(window * fs)
  let sum = 0
  let best = 0
  for (let i = 0; i < k.length; i += 1) {
    sum += k[i] * k[i]
    if (i >= n) sum -= k[i - n] * k[i - n]
    best = Math.max(best, sum)
  }
  return -0.691 + 10 * Math.log10(Math.max(best / n, 1e-12))
}

/** True peak (dBTP) with 4x windowed-sinc oversampling. */
export function truePeak(samples) {
  const taps = 16
  let peak = 0
  for (let i = 0; i < samples.length; i += 1) {
    peak = Math.max(peak, Math.abs(samples[i]))
    for (let phase = 1; phase < 4; phase += 1) {
      const t = phase / 4
      let value = 0
      for (let k = -taps + 1; k <= taps; k += 1) {
        const j = i + k
        if (j < 0 || j >= samples.length) continue
        const x = k - t
        const sinc = Math.sin(Math.PI * x) / (Math.PI * x)
        const window = 0.5 + 0.5 * Math.cos((Math.PI * x) / taps)
        value += samples[j] * sinc * window
      }
      peak = Math.max(peak, Math.abs(value))
    }
  }
  return gainToDb(peak)
}

/**
 * Spectral balance of the whole sound (rectangular DFT, 25 Hz steps to 12 kHz; the files start and end at
 * zero, so no window is needed, and a window would hide the attack where the highs are).
 * Returns the energy-weighted centroid and the share of energy per band.
 */
export function spectrum(samples, fs = SAMPLE_RATE) {
  const bands = { low: 0, lowMid: 0, highMid: 0, high: 0 }
  let weighted = 0
  let total = 0
  for (let f = 25; f <= 12000; f += 25) {
    const w = (2 * Math.PI * f) / fs
    let re = 0, im = 0
    for (let i = 0; i < samples.length; i += 1) {
      re += samples[i] * Math.cos(w * i)
      im -= samples[i] * Math.sin(w * i)
    }
    const energy = re * re + im * im
    weighted += energy * f
    total += energy
    if (f < 250) bands.low += energy
    else if (f < 1000) bands.lowMid += energy
    else if (f < 4000) bands.highMid += energy
    else bands.high += energy
  }
  for (const key of Object.keys(bands)) bands[key] = Math.round((bands[key] / total) * 100)
  return { centroidHz: Math.round(weighted / total), bands }
}

/** 16-bit PCM mono WAV with TPDF dither. */
export function encodeWav(samples, fs = SAMPLE_RATE, seed = 1) {
  const random = rng(seed)
  const data = Buffer.alloc(samples.length * 2)
  for (let i = 0; i < samples.length; i += 1) {
    const dither = (random() - random()) / 32768
    const v = Math.max(-1, Math.min(1, samples[i] + dither))
    data.writeInt16LE(Math.round(v * 32767), i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(fs, 24)
  header.writeUInt32LE(fs * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}
