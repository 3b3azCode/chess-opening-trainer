// Renders the caped rook of the emails (original model) with the project's three.js, into node_modules/.cache/emails.
// Run from the project root: node scripts/emails/render-rook.mjs, then python scripts/emails/build-emails.py node_modules/.cache/emails
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const root = 'node_modules/three/build/'
const out = 'node_modules/.cache/emails/rook.png'
mkdirSync('node_modules/.cache/emails', { recursive: true })
const W = 290, H = 240, S = 4
const scene = `
import * as T from '/three.module.js'
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(${W * S}, ${H * S}); document.body.append(r.domElement)
r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NoToneMapping
const s = new T.Scene(); const PANEL = new T.Color('#eaf5ef'); s.background = PANEL
const cam = new T.PerspectiveCamera(29.5, ${W / H}, 0.1, 100); cam.position.set(0, 8.2, 11); cam.lookAt(0, .66, 0)
s.add(new T.HemisphereLight('#ffffff', '#8fb5a2', 1.55))
const key = new T.DirectionalLight('#ffffff', 1.9); key.position.set(-4.2, 11, 4.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); s.add(key)
const rim = new T.DirectionalLight('#6ff0ad', 1.6); rim.position.set(5, 4, -5); s.add(rim)
const ivory = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 })
// Gold at the battlements, blending into plain white at the waist.
const GOLD = new T.Color('#fbc768'), WHITE = new T.Color('#ffffff')
const gild = (g) => { const y = g.attributes.position, c = []; for (let i = 0; i < y.count; i++) { const t = Math.min(1, Math.max(0, (y.getY(i) - .95) / 2.15)), k = WHITE.clone().lerp(GOLD, t * t * (3 - 2 * t)); c.push(k.r, k.g, k.b) } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g }
const add = (g, m, p = s) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o }
const rook = new T.Group(); s.add(rook)
const P = [[0,0],[1.12,0],[1.16,.08],[1.16,.26],[1.08,.36],[.98,.4],[.98,.5],[.88,.6],[.76,.78],[.66,1.1],[.6,1.5],[.585,1.9],[.61,2.1],[.76,2.2],[.8,2.28],[.76,2.36],[.7,2.42],[.8,2.56],[.86,2.64],[.86,2.86],[0,2.86]]
add(gild(new T.LatheGeometry(P.map(([x, y]) => new T.Vector2(x, y)), 96)), ivory, rook)
// Battlements
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2 + 0.26, half = 0.33
  const sh = new T.Shape(); sh.absarc(0, 0, .86, a - half, a + half, false); sh.absarc(0, 0, .55, a + half, a - half, true)
  const g = new T.ExtrudeGeometry(sh, { depth: .34, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 3, curveSegments: 16 }); g.rotateX(-Math.PI / 2); g.translate(0, 2.85, 0); add(gild(g), ivory, rook)
}
add(new T.CylinderGeometry(.53, .53, .02, 48), new T.MeshStandardMaterial({ color: '#cf9c48', roughness: .8 }), rook).position.y = 2.87
// Cape: hangs from the neck, opens at the front, sweeps backwards (+x side of the picture).
const BACK = -0.2, N = 320, M = 180, pos = [], idx = [], col = [], CLOTH = new T.Color('#12915a'), TRIM = new T.Color('#d8f7e5')
for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
  const v = j / M, u = i / N * 2 - 1, spread = 1.95 - .55 * v, a = u * spread
  const fold = Math.sin(a * 7.2 + .4) * .2 * Math.pow(v, .75) + Math.sin(a * 3.1) * .05 * v
  const R = .74 + .2 * v + .72 * Math.pow(v, 1.5) + fold
  const sweep = .75 * Math.pow(v, 1.9) * (0.6 + .4 * Math.cos(a)), x = Math.cos(a) * R + sweep, z = Math.sin(a) * R * (1 + .12 * v)
  const y = 2.2 - 2.12 * v + .1 * Math.pow(v, 3) * Math.sin(a * 2.4 + .7) + .12 * Math.pow(v, 3) * Math.cos(a)
  const t = v > .93 || Math.abs(u) > .962 ? TRIM : CLOTH; col.push(t.r, t.g, t.b)
  pos.push(x * Math.cos(BACK) - z * Math.sin(BACK), Math.max(.03, y), x * Math.sin(BACK) + z * Math.cos(BACK))
  if (i < N && j < M) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1) }
}
const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); cg.setIndex(idx); cg.computeVertexNormals()
add(cg, new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide }))
const collar = add(new T.TorusGeometry(.71, .085, 20, 80), new T.MeshStandardMaterial({ color: '#0e6f42', roughness: .5 })); collar.rotation.x = Math.PI / 2; collar.position.y = 2.17
const clasp = add(new T.SphereGeometry(.125, 32, 24), new T.MeshStandardMaterial({ color: '#4cd08a', roughness: .25 })); clasp.position.set(-Math.cos(BACK) * .76, 2.14, -Math.sin(BACK) * .76 + .0)
// A 5x5 piece of chessboard, and two pawns
const board = new T.Group(); s.add(board)
const Q = 1, flat = (color) => new T.MeshStandardMaterial({ color, roughness: .9 })
for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) { const q = add(new T.BoxGeometry(Q, .1, Q), flat((x + z) % 2 ? '#ffffff' : '#57ab82'), board); q.position.set((x - 2) * Q, -.05, (z - 2) * Q); q.castShadow = false }
const base = add(new T.BoxGeometry(5 * Q + .22, .3, 5 * Q + .22), flat('#0e6f42'), board); base.position.y = -.17
board.rotation.y = .62
const PP = [[0,0],[.42,0],[.44,.12],[.38,.2],[.3,.28],[.2,.46],[.15,.72],[.15,.78],[.25,.83],[.25,.88],[.14,.92]]
for (const [x, z] of [[-2, -1], [-2, 1]]) {
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#1d8a58', roughness: .4 })
  add(new T.LatheGeometry(PP.map(([a, b]) => new T.Vector2(a, b)), 64), m, g); add(new T.SphereGeometry(.245, 48, 32), m, g).position.y = 1.08
  g.position.set(x * Q, 0, z * Q); g.scale.setScalar(1.05); board.add(g)
}
r.render(s, cam)
const src = r.domElement, c = document.createElement('canvas'); c.width = ${W}; c.height = ${H}; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, ${W}, ${H})
const img = x.getImageData(0, 0, ${W}, ${H})
// One strip per pixel row: as few gradient stops as keep every pixel within TOL of the render.
const rows = [], TOL = 7, EDGE = 45, empty = at0()
function at0() { return [0, 1, 2].map((n) => img.data[n]).join() }
for (let py = 0; py < ${H}; py++) {
  const at = (px) => { const k = (py * ${W} + px) * 4; return [img.data[k], img.data[k + 1], img.data[k + 2]] }, keep = [0, ${W} - 1]
  // The plain background ends exactly at the drawing, so no edge colour runs out into it.
  const plain = (q) => at(q).join() === empty
  for (let q = 1; q < ${W} - 2; q++) if (plain(q) !== plain(q + 1)) keep.push(q, q + 1)
  // A single pixel between two others is a smoothed edge: the ramp between its neighbours is close enough.
  const split = (a, b) => { const A = at(a), B = at(b); let worst = b - a === 2 ? EDGE / TOL : 1, w = -1
    for (let q = a + 1; q < b; q++) { const t = (q - a) / (b - a), C = at(q), e = Math.max(...C.map((v, n) => Math.abs(v - A[n] - (B[n] - A[n]) * t))) / TOL; if (e > worst) { worst = e; w = q } }
    if (w > 0) { keep.push(w); split(a, w); split(w, b) } }
  const fixed = [...new Set(keep)].sort((a, b) => a - b); fixed.slice(1).forEach((q, n) => split(fixed[n], q)); rows.push([...new Set(keep)].sort((a, b) => a - b).map((q) => [q, '#' + at(q).map((v) => v.toString(16).padStart(2, '0')).join('')]))
}
window.__rows = rows; window.__done = c.toDataURL()
`
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text())); p.on('pageerror', (e) => console.log(e.message))
await p.route('http://x.test/**', (q) => { const n = new URL(q.request().url()).pathname; return n === '/' ? q.fulfill({ contentType: 'text/html', body: `<body><script type="module">${scene}</script>` }) : n === '/favicon.ico' ? q.fulfill({ status: 204 }) : q.fulfill({ contentType: 'text/javascript', body: readFileSync(root + n) }) })
await p.goto('http://x.test/'); await p.waitForFunction(() => window.__done, null, { timeout: 60000 }); await p.waitForTimeout(1500)
const url = await p.evaluate(() => window.__done)
const rows = await p.evaluate(() => window.__rows)
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await p.setViewportSize({ width: 900, height: 750 }); await p.setContent(`<body style="margin:0"><img src="${url}" width=900>`); await p.screenshot({ path: out.replace('.png', '3.png') }); writeFileSync(out.replace('.png', '.json'), JSON.stringify(rows)); console.log(rows.length, rows.flat().length); await b.close()
