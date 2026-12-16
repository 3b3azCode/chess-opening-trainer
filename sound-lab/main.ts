/**
 * Sound Lab: listen to and approve the procedural sound library before it goes into the app.
 * Dev server only (http://localhost:5173/sound-lab/); `vite build` builds the app's index.html alone.
 */
import { renderSound } from '@/audio/wood'
import type { SynthSound } from '@/audio/wood'

interface FileInfo {
  file: string
  option?: string
  /** Take number when an option has several takes of itself. */
  take?: number
  note?: string
  durationMs: number
  bytes: number
  loudness: number
  truePeak: number
  centroidHz: number
  limited: boolean
}

interface Effect {
  id: string
  label: string
  description: string
  target: number
  kind: 'variants' | 'options'
  approvedInRound?: number
  files: FileInfo[]
}

interface Manifest {
  version: number
  sampleRate: number
  effects: Effect[]
}

type Status = 'pending' | 'approved' | 'change'
interface Decision {
  status: Status
  option?: string
  note: string
}

const $ = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id)
  if (element === null) throw new Error(`#${id} missing`)
  return element as T
}

const context = new AudioContext({ latencyHint: 'interactive' })
const buffers = new Map<string, AudioBuffer>()
let current: { source: AudioBufferSourceNode; gain: GainNode } | null = null
let sequenceTimers: number[] = []

const volumeInput = $<HTMLInputElement>('volume')
const cutInput = $<HTMLInputElement>('cut')

/** Decisions are kept per manifest version, so each review round starts clean. */
let storageKey = 'cot.soundlab.v0'
function loadDecisions(): Record<string, Decision> {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw === null ? {} : (JSON.parse(raw) as Record<string, Decision>)
  } catch {
    return {}
  }
}
let decisions: Record<string, Decision> = {}
const decisionFor = (effect: Effect): Decision =>
  (decisions[effect.id] ??= { status: 'pending', note: '', ...(effect.kind === 'options' ? { option: effect.files[0]?.option } : {}) })

/** Plays a decoded buffer. With "cut" on, the previous sound fades out in 8 ms, as the app will do. */
function play(buffer: AudioBuffer): void {
  if (context.state === 'suspended') void context.resume()
  const now = context.currentTime
  if (cutInput.checked && current !== null) {
    current.gain.gain.setValueAtTime(current.gain.gain.value, now)
    current.gain.gain.linearRampToValueAtTime(0, now + 0.008)
    current.source.stop(now + 0.01)
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  const gain = context.createGain()
  gain.gain.value = Number(volumeInput.value) / 100
  source.connect(gain).connect(context.destination)
  source.start(now)
  const voice = { source, gain }
  current = voice
  source.onended = () => {
    if (current === voice) current = null
  }
}

function playFile(file: string): void {
  const buffer = buffers.get(file)
  if (buffer !== undefined) play(buffer)
}

function stopAll(): void {
  for (const timer of sequenceTimers) clearTimeout(timer)
  sequenceTimers = []
  if (current !== null) {
    current.source.stop()
    current = null
  }
}

const lastVariant = new Map<string, string>()
/** The files the app would choose from: all variants, or the takes of the chosen option. */
function poolOf(effect: Effect): FileInfo[] {
  if (effect.kind === 'variants') return effect.files
  const choice = decisionFor(effect).option
  const chosen = effect.files.filter((f) => f.option === choice)
  return chosen.length > 0 ? chosen : effect.files.slice(0, 1)
}

/** The file the app would play: a random one from the pool, never the same twice in a row. */
function pick(effect: Effect): string {
  const files = poolOf(effect)
  const last = lastVariant.get(effect.id)
  const pool = files.length > 1 ? files.filter((f) => f.file !== last) : files
  const chosen = pool[Math.floor(Math.random() * pool.length)]!.file
  lastVariant.set(effect.id, chosen)
  return chosen
}

function drawWave(canvas: HTMLCanvasElement, buffer: AudioBuffer, maxSeconds: number): void {
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.round(canvas.clientWidth * ratio)
  canvas.height = Math.round(canvas.clientHeight * ratio)
  const g = canvas.getContext('2d')
  if (g === null) return
  const data = buffer.getChannelData(0)
  const width = Math.max(1, Math.round((canvas.width * buffer.duration) / maxSeconds))
  const step = data.length / width
  const mid = canvas.height / 2
  g.fillStyle = '#81b64c'
  for (let x = 0; x < width; x += 1) {
    let top = 0
    for (let i = Math.floor(x * step); i < Math.floor((x + 1) * step); i += 1) top = Math.max(top, Math.abs(data[i] ?? 0))
    const h = Math.max(1, top * mid)
    g.fillRect(x, mid - h, 1, h * 2)
  }
}

function summaryText(manifest: Manifest): string {
  const lines = manifest.effects.map((effect) => {
    const d = decisionFor(effect)
    const option = effect.kind === 'options' ? ` option ${d.option ?? '?'}` : ''
    const note = d.note.trim() === '' ? '' : ` - ${d.note.trim()}`
    return `${effect.id}: ${d.status}${option}${note}`
  })
  return `Sound Lab decisions (manifest v${manifest.version})\n${lines.join('\n')}`
}

function save(manifest: Manifest): void {
  localStorage.setItem(storageKey, JSON.stringify(decisions))
  $('summary').textContent = summaryText(manifest)
}

function renderEffect(effect: Effect, manifest: Manifest, maxSeconds: number): HTMLElement {
  const card = document.createElement('article')
  card.className = 'card'
  const decision = decisionFor(effect)
  const badge = document.createElement('span')
  const setBadge = (): void => {
    badge.className = `badge ${decision.status}`
    badge.textContent = decision.status === 'change' ? 'needs change' : decision.status
  }
  setBadge()

  const header = document.createElement('header')
  const title = document.createElement('h3')
  title.textContent = effect.label
  header.append(title)
  if (effect.approvedInRound !== undefined) {
    const earlier = document.createElement('span')
    earlier.className = 'badge approved'
    earlier.textContent = `approved in round ${effect.approvedInRound}`
    header.append(earlier)
  }
  header.append(badge)
  const description = document.createElement('p')
  description.textContent = effect.description
  card.append(header, description)

  const rows: { row: HTMLElement; info: FileInfo }[] = []
  effect.files.forEach((info, index) => {
    const row = document.createElement('div')
    row.className = 'file'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'play'
    button.textContent = info.option === undefined ? String(index + 1) : `${info.option}${info.take ?? ''}`
    button.title = `Play ${info.file}`
    button.addEventListener('click', () => playFile(info.file))
    const canvas = document.createElement('canvas')
    row.append(button, canvas)
    if (info.note !== undefined && (info.take ?? 1) === 1) {
      const note = document.createElement('div')
      note.className = 'note'
      note.textContent = info.note
      row.append(note)
    }
    const stats = document.createElement('div')
    stats.className = 'stats'
    stats.textContent =
      `${info.durationMs} ms · ${info.loudness} LUFS (100 ms) · ${info.truePeak} dBTP · ${info.centroidHz} Hz centroid · ` +
      `${Math.round(info.bytes / 1024)} KB${info.limited ? ' · peak-limited' : ''}`
    row.append(stats)
    card.append(row)
    rows.push({ row, info })
    requestAnimationFrame(() => {
      const buffer = buffers.get(info.file)
      if (buffer !== undefined) drawWave(canvas, buffer, maxSeconds)
    })
  })

  const markSelected = (): void => {
    for (const { row, info } of rows) row.classList.toggle('selected', effect.kind === 'options' && info.option === decision.option)
  }
  markSelected()

  const controls = document.createElement('div')
  controls.className = 'decision'
  const hasTakes = effect.kind === 'variants' ? effect.files.length > 1 : effect.files.some((f) => f.take !== undefined)
  if (hasTakes) {
    const random = document.createElement('button')
    random.type = 'button'
    random.textContent = 'Random take'
    random.title = 'Random take of the chosen option, never the same twice'
    random.addEventListener('click', () => playFile(pick(effect)))
    const all = document.createElement('button')
    all.type = 'button'
    all.textContent = 'All takes in a row'
    all.addEventListener('click', () => runSequence(poolOf(effect).map((f) => [f.file, 450] as const)))
    controls.append(random, all)
  }
  if (effect.kind === 'options') {
    const label = document.createElement('span')
    label.textContent = 'Use:'
    controls.append(label)
    const optionNames = [...new Set(effect.files.map((f) => f.option))]
    for (const name of optionNames) {
      const info = { option: name }
      const choice = document.createElement('label')
      const radio = document.createElement('input')
      radio.type = 'radio'
      radio.name = `option-${effect.id}`
      radio.checked = decision.option === info.option
      radio.addEventListener('change', () => {
        decision.option = info.option
        markSelected()
        save(manifest)
      })
      choice.append(radio, ` ${info.option ?? ''}`)
      controls.append(choice)
    }
  }
  const status = document.createElement('select')
  for (const [value, text] of [
    ['pending', 'Not decided'],
    ['approved', 'Approve'],
    ['change', 'Needs change'],
  ] as const) {
    const option = document.createElement('option')
    option.value = value
    option.textContent = text
    status.append(option)
  }
  status.value = decision.status
  status.addEventListener('change', () => {
    decision.status = status.value as Status
    setBadge()
    save(manifest)
  })
  const note = document.createElement('input')
  note.type = 'text'
  note.placeholder = 'Notes (what to change)'
  note.value = decision.note
  note.addEventListener('input', () => {
    decision.note = note.value
    save(manifest)
  })
  controls.append(status, note)
  card.append(controls)
  return card
}

function runSequence(steps: readonly (readonly [string, number])[]): void {
  stopAll()
  let at = 0
  for (const [file, gap] of steps) {
    sequenceTimers.push(window.setTimeout(() => playFile(file), at))
    at += gap
  }
}

function renderSequences(manifest: Manifest): void {
  const byId = new Map(manifest.effects.map((e) => [e.id, e]))
  const s = (id: string): string => {
    const effect = byId.get(id)
    if (effect === undefined) throw new Error(`effect ${id} missing`)
    return pick(effect)
  }
  // Each step: the sound the app would play for that move, and the pause before the next one (ms).
  const sequences: { label: string; steps: () => (readonly [string, number])[] }[] = [
    {
      label: 'Italian Game at playing pace',
      steps: () => {
        const moves: [string, number][] = [
          ['move', 650], ['move', 650], ['move', 650], ['move', 650], ['move', 650], ['move', 650], // e4 e5 Nf3 Nc6 Bc4 Bc5
          ['move', 650], ['move', 650], ['move', 650], ['capture', 650], ['capture', 650], // c3 Nf6 d4 exd4 cxd4
          ['check', 900], ['move', 650], ['check', 900], ['capture', 650], // Bb4+ Bd2 Bxd2+ Nbxd2
          ['move', 650], ['capture', 650], ['capture', 650], ['castle', 900], ['castle', 900], // d5 exd5 Nxd5 O-O O-O
        ]
        return moves.map(([id, gap]) => [s(id), gap] as const)
      },
    },
    { label: 'Fast navigation (16 steps)', steps: () => Array.from({ length: 16 }, (_, i) => [s(i % 5 === 3 ? 'capture' : 'move'), 110] as const) },
    { label: 'Many moves (fatigue test)', steps: () => Array.from({ length: 30 }, () => [s('move'), 420] as const) },
    {
      label: 'Puzzle: wrong, then right',
      steps: () => [[s('move'), 900], [s('puzzle-wrong'), 1300], [s('move'), 900], [s('puzzle-correct'), 900]],
    },
    {
      label: 'Endings: promotion, mate, draw',
      steps: () => [[s('promotion'), 1300], [s('checkmate'), 1600], [s('game-over'), 900]],
    },
  ]
  const host = $('sequences')
  for (const sequence of sequences) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = sequence.label
    button.addEventListener('click', () => runSequence(sequence.steps()))
    host.append(button)
  }
}

function renderCurrent(): void {
  const names: SynthSound[] = ['move', 'capture', 'castle', 'check', 'game-end']
  const host = $('current')
  for (const name of names) {
    const samples = renderSound(name, context.sampleRate)
    const buffer = context.createBuffer(1, samples.length, context.sampleRate)
    buffer.copyToChannel(samples, 0)
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = `Current: ${name}`
    // The app plays these at volume 0.8; the slider applies on top, as for the new files.
    button.addEventListener('click', () => play(buffer))
    host.append(button)
  }
}

async function main(): Promise<void> {
  const manifest = (await (await fetch('/sounds/manifest.json', { cache: 'no-store' })).json()) as Manifest
  storageKey = `cot.soundlab.v${manifest.version}`
  decisions = loadDecisions()
  $('round').textContent = `Review round ${manifest.version}`
  const files = manifest.effects.flatMap((e) => e.files)
  await Promise.all(
    files.map(async (info) => {
      const data = await (await fetch(`/sounds/${info.file}`, { cache: 'no-store' })).arrayBuffer()
      buffers.set(info.file, await context.decodeAudioData(data))
    }),
  )
  const maxSeconds = Math.max(...files.map((f) => f.durationMs)) / 1000
  const host = $('effects')
  for (const effect of manifest.effects) host.append(renderEffect(effect, manifest, maxSeconds))
  renderSequences(manifest)
  renderCurrent()
  save(manifest)

  volumeInput.addEventListener('input', () => {
    $('volume-value').textContent = `${volumeInput.value}%`
  })
  $('stop').addEventListener('click', stopAll)
  $('copy').addEventListener('click', () => {
    navigator.clipboard.writeText(summaryText(manifest)).then(
      () => ($('copied').textContent = 'Copied.'),
      () => ($('copied').textContent = 'Clipboard blocked: select the text below and copy it.'),
    )
  })
}

main().catch((error: unknown) => {
  document.body.prepend(Object.assign(document.createElement('p'), { textContent: `Sound Lab failed to load: ${String(error)}` }))
})
