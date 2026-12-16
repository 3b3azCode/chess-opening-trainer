import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SoundName } from '@/audio/move-sounds'
import { SOUND_FILES, SYNTH_FALLBACK, soundUrl } from '@/audio/sound-files'

const NAMES: readonly SoundName[] = ['move', 'capture', 'castle', 'check', 'promotion', 'checkmate', 'game-over', 'puzzle-correct', 'puzzle-wrong']

describe('sound files', () => {
  it('every sound has at least one file and a fallback entry', () => {
    for (const name of NAMES) {
      expect(SOUND_FILES[name].length, name).toBeGreaterThan(0)
      expect(name in SYNTH_FALLBACK, name).toBe(true)
    }
  })

  it.each(Object.values(SOUND_FILES).flat())('%s.wav exists: 16-bit mono 48 kHz PCM, short, below 0 dBFS', (file) => {
    const wav = readFileSync(path.resolve('public/sounds', `${file}.wav`))
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF')
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE')
    expect(wav.readUInt16LE(20)).toBe(1) // PCM
    expect(wav.readUInt16LE(22)).toBe(1) // mono
    expect(wav.readUInt32LE(24)).toBe(48000)
    expect(wav.readUInt16LE(34)).toBe(16)
    const samples = (wav.length - 44) / 2
    expect(samples / 48000).toBeLessThan(1)
    let peak = 0
    for (let i = 0; i < samples; i += 1) peak = Math.max(peak, Math.abs(wav.readInt16LE(44 + i * 2)))
    expect(peak).toBeLessThan(32767 * 0.9) // the generator keeps true peaks under -1 dBTP
  })

  it('builds file URLs under the base path', () => {
    expect(soundUrl('move-a-1')).toBe(`${import.meta.env.BASE_URL}sounds/move-a-1.wav`)
  })
})

/** A minimal Web Audio stand-in: records what plays. */
class FakeContext {
  static started: { buffer: unknown; gain: number }[] = []
  static stopped = 0
  state = 'running'
  currentTime = 0
  sampleRate = 48000
  resume = vi.fn(() => Promise.resolve())
  createBuffer(_channels: number, length: number) {
    return { length, copyToChannel: () => undefined }
  }
  createGain() {
    const param = { value: 1, cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }
    return { gain: param, connect: (next: unknown) => next, disconnect: () => undefined }
  }
  createBufferSource() {
    const source = {
      buffer: null as unknown,
      onended: null as null | (() => void),
      connect: (gain: { gain: { value: number } }) => {
        source.gainNode = gain
        return gain
      },
      gainNode: null as null | { gain: { value: number } },
      disconnect: () => undefined,
      start: () => FakeContext.started.push({ buffer: source.buffer, gain: source.gainNode?.gain.value ?? 1 }),
      stop: () => {
        FakeContext.stopped += 1
      },
    }
    return source
  }
  get destination() {
    return {}
  }
}

class FakeOffline {
  decodeAudioData = vi.fn((data: ArrayBuffer) => Promise.resolve({ decodedFrom: new TextDecoder().decode(data) }))
}

describe('playSound with files', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('preloads every file, plays takes without repeats, cuts the previous sound and falls back to synthesis', async () => {
    FakeContext.started = []
    FakeContext.stopped = 0
    vi.stubGlobal('AudioContext', FakeContext)
    vi.stubGlobal('OfflineAudioContext', FakeOffline)
    const requested: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        requested.push(url)
        // One file fails to load: its sound must fall back.
        if (url.endsWith('check-a.wav')) return Promise.resolve({ ok: false })
        return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url).buffer) })
      }),
    )
    const { playSound, preloadSounds } = await import('@/audio/synth')
    await preloadSounds()
    expect(requested).toHaveLength(new Set(Object.values(SOUND_FILES).flat()).size)

    for (let i = 0; i < 12; i += 1) playSound('move')
    const takes = FakeContext.started.map((s) => (s.buffer as { decodedFrom: string }).decodedFrom)
    expect(takes.every((url) => /move-a-\d\.wav$/.test(url))).toBe(true)
    for (let i = 1; i < takes.length; i += 1) expect(takes[i]).not.toBe(takes[i - 1])
    expect(new Set(takes).size).toBeGreaterThan(2)
    expect(FakeContext.stopped).toBe(11) // each new sound cut the one before
    expect(FakeContext.started.every((s) => s.gain === 1)).toBe(true)

    playSound('check') // its file failed: the synthesized check plays, at its old level
    const fallback = FakeContext.started.at(-1)!
    expect((fallback.buffer as { decodedFrom?: string }).decodedFrom).toBeUndefined()
    expect(fallback.gain).toBe(0.8)
  })
})
