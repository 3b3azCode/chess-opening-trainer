// Renders the caped rook of the emails (original model) with the project's three.js, into node_modules/.cache/emails.
// Run from the project root: node scripts/emails/render-rook.mjs, then python scripts/emails/build-emails.py node_modules/.cache/emails
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const root = 'node_modules/three/build/'
const out = 'node_modules/.cache/emails/rook.png'
mkdirSync('node_modules/.cache/emails', { recursive: true })
const W = 208, H = 164, S = 4
const scene = `
import * as T from '/three.module.js'
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(${W * S}, ${H * S}); document.body.append(r.domElement)
r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NoToneMapping
const s = new T.Scene(); const PANEL = new T.Color('#d3ebde'); s.background = PANEL
const cam = new T.PerspectiveCamera(25.5, ${W / H}, 0.1, 100); cam.position.set(0, 7.4, 10.2); cam.lookAt(0.42, 1.5, 0)
s.add(new T.HemisphereLight('#ffffff', '#8fb5a2', 1.55))
const key = new T.DirectionalLight('#ffffff', 1.9); key.position.set(-4.2, 11, 4.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); s.add(key)
const rim = new T.DirectionalLight('#6ff0ad', 1.6); rim.position.set(5, 4, -5); s.add(rim)
const ivory = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })
const add = (g, m, p = s) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o }
const rook = new T.Group(); s.add(rook)
const P = [[0,0],[1.12,0],[1.16,.08],[1.16,.26],[1.08,.36],[.98,.4],[.98,.5],[.88,.6],[.76,.78],[.66,1.1],[.6,1.5],[.585,1.9],[.61,2.1],[.76,2.2],[.8,2.28],[.76,2.36],[.7,2.42],[.8,2.56],[.86,2.64],[.86,2.86],[0,2.86]]
add(new T.LatheGeometry(P.map(([x, y]) => new T.Vector2(x, y)), 96), ivory, rook)
// Battlements
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2 + 0.26, half = 0.33
  const sh = new T.Shape(); sh.absarc(0, 0, .86, a - half, a + half, false); sh.absarc(0, 0, .55, a + half, a - half, true)
  const g = new T.ExtrudeGeometry(sh, { depth: .34, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 3, curveSegments: 16 }); g.rotateX(-Math.PI / 2); g.translate(0, 2.85, 0); add(g, ivory, rook)
}
add(new T.CylinderGeometry(.53, .53, .02, 48), new T.MeshStandardMaterial({ color: '#9fb7a8', roughness: .8 }), rook).position.y = 2.87
// Cape: hangs from the neck, opens at the front, sweeps backwards (+x side of the picture).
const BACK = -0.2, N = 160, M = 90, pos = [], idx = []
for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
  const v = j / M, u = i / N * 2 - 1, spread = 1.95 - .55 * v, a = u * spread
  const fold = Math.sin(a * 9 + .6) * .17 * Math.pow(v, .7) + Math.sin(a * 3.1) * .05 * v
  const R = .74 + .2 * v + .72 * Math.pow(v, 1.5) + fold
  const sweep = .75 * Math.pow(v, 1.9) * (0.6 + .4 * Math.cos(a)), x = Math.cos(a) * R + sweep, z = Math.sin(a) * R * (1 + .12 * v)
  const y = 2.2 - 2.12 * v + .1 * Math.pow(v, 3) * Math.sin(a * 2.4 + .7) + .12 * Math.pow(v, 3) * Math.cos(a)
  pos.push(x * Math.cos(BACK) - z * Math.sin(BACK), Math.max(.03, y), x * Math.sin(BACK) + z * Math.cos(BACK))
  if (i < N && j < M) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1) }
}
const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); cg.computeVertexNormals()
add(cg, new T.MeshStandardMaterial({ color: '#17935a', roughness: .62, side: T.DoubleSide }))
const collar = add(new T.TorusGeometry(.71, .085, 20, 80), new T.MeshStandardMaterial({ color: '#0e6f42', roughness: .5 })); collar.rotation.x = Math.PI / 2; collar.position.y = 2.17
const clasp = add(new T.SphereGeometry(.125, 32, 24), new T.MeshStandardMaterial({ color: '#4cd08a', roughness: .25 })); clasp.position.set(-Math.cos(BACK) * .76, 2.14, -Math.sin(BACK) * .76 + .0)
// Board, fading into the panel colour
const board = new T.Group(); s.add(board)
for (let x = -3; x < 3; x++) for (let z = -3; z < 3; z++) { const q = add(new T.PlaneGeometry(1.7, 1.7), new T.MeshLambertMaterial({ color: (x + z) % 2 ? '#4f9f78' : '#f4faf6' }), board); q.rotation.x = -Math.PI / 2; q.position.set((x + .5) * 1.7, 0, (z + .5) * 1.7); q.castShadow = false }
board.rotation.y = .62; board.position.set(.2, 0, .2)
r.render(s, cam)
const src = r.domElement, c = document.createElement('canvas'); c.width = ${W}; c.height = ${H}; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, ${W}, ${H})
// Which pixels are the board? Render it alone in black/white and fade only those.
rook.visible = false; s.children.forEach((o) => { if (o.isMesh) o.visible = false }); window.__done = c.toDataURL()
board.traverse((o) => { if (o.isMesh) o.material = new T.MeshBasicMaterial({ color: 'black' }) }); s.background = new T.Color('black')
rook.visible = true; s.children.forEach((o) => { if (o.isMesh) o.visible = true }); s.traverse((o) => { if (o.isMesh && o.parent !== board) o.material = new T.MeshBasicMaterial({ color: 'white', side: T.DoubleSide }) })
r.render(s, cam); const mc = document.createElement('canvas'); mc.width = ${W}; mc.height = ${H}; const mx = mc.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(src, 0, 0, ${W}, ${H})
const img = x.getImageData(0, 0, ${W}, ${H}), mk = mx.getImageData(0, 0, ${W}, ${H}).data, bg = [0xd3, 0xeb, 0xde]
for (let py = 0; py < ${H}; py++) for (let px = 0; px < ${W}; px++) {
  const k = (py * ${W} + px) * 4, d = Math.hypot((px / ${W} - .5) / .46, (py / ${H} - .672) / .315), fade = Math.min(1, Math.max(0, (1 - d) / .42)), keep = Math.max(mk[k] / 255, fade)
  for (let q = 0; q < 3; q++) img.data[k + q] = img.data[k + q] * keep + bg[q] * (1 - keep)
}
x.putImageData(img, 0, 0); 
// One strip per pixel row: as few gradient stops as keep every pixel within TOL of the render.
const rows = [], tol = (px, py) => (mk[(py * 300 + px) * 4] > 128 ? 13.5 : 6.5)
for (let py = 0; py < ${H}; py++) {
  const at = (px) => { const k = (py * ${W} + px) * 4; return [img.data[k], img.data[k + 1], img.data[k + 2]] }, keep = [0, ${W} - 1]
  const split = (a, b) => { const A = at(a), B = at(b); // One pixel between two others is a smoothed edge: the ramp between its neighbours is close enough.
    let worst = b - a === 2 ? 8 : 1, w = -1
    for (let q = a + 1; q < b; q++) { const t = (q - a) / (b - a), C = at(q), e = Math.max(...C.map((v, n) => Math.abs(v - A[n] - (B[n] - A[n]) * t))) / tol(q, py); if (e > worst) { worst = e; w = q } }
    if (w > 0) { keep.push(w); split(a, w); split(w, b) } }
  const plain = (q) => at(q).every((v, n) => Math.abs(v - bg[n]) < 2)
  if (py < ${H} * .36) for (let q = 1; q < ${W} - 2; q++) if (plain(q) !== plain(q + 1)) keep.push(q, q + 1)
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
