#!/usr/bin/env node
// Bidkea stills: renders public/smartrotom/bidkea/models/<slug>.glb to stills/<slug>.webp.
//
//   node scripts/tools/bidkea-stills/render.mjs [--out <dir>] <slug> [slug ...]
//
// Run by build-bidkea-assets.mjs after the GLBs are written (own process: sharp lives here, not there).
// A static page (index.html) is served by the ~30-line http server below together with three and the GLBs;
// headless Chromium on swiftshader renders it. No app route, no new dependency (D17).
// Fails (exit 1) naming the piece when a still is over 60 KB or the render is blank.

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..', '..')
const STILL_BUDGET_BYTES = 60 * 1024
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' }
const req = createRequire(path.join(root, 'apps/web/package.json'))

function fail(message) {
  console.error(`bidkea-stills: ${message}`)
  process.exit(1)
}

const args = process.argv.slice(2)
let out = path.join(root, 'public/smartrotom/bidkea')
const slugs = []
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--out') out = path.resolve(args[++i])
  else slugs.push(args[i])
}
if (!slugs.length) fail('usage: [--out <dir>] <slug> ...')

// three's package "exports" hides package.json: resolve the entry and walk up to the package dir.
const threeDir = path.dirname(path.dirname(req.resolve('three')))
const modelsDir = path.join(out, 'models')

const server = http.createServer((rq, rs) => {
  const url = decodeURIComponent(rq.url.split('?')[0])
  let file = null
  if (url === '/') file = path.join(here, 'index.html')
  else if (url.startsWith('/three/')) file = path.join(threeDir, url.slice(7))
  else if (url.startsWith('/models/')) file = path.join(modelsDir, url.slice(8))
  const allowed = file && [here, threeDir, modelsDir].some((dir) => file.startsWith(dir + path.sep))
  if (!allowed || !fs.existsSync(file)) { rs.writeHead(404); rs.end(); return }
  rs.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(rs)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`

const sharp = (await import('sharp')).default
const { chromium } = req('playwright')
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const stillsDir = path.join(out, 'stills')
fs.mkdirSync(stillsDir, { recursive: true })
const problems = []
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 480 } })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  await page.goto(base)
  await page.waitForFunction(() => window.harnessReady === true, null, { timeout: 30000 })
  for (const slug of slugs) {
    const glb = path.join(modelsDir, `${slug}.glb`)
    if (!fs.existsSync(glb)) { problems.push(`${slug}: ${glb} does not exist`); continue }
    const info = await page.evaluate((url) => window.renderPiece(url), `/models/${slug}.glb`)
    const png = await page.locator('canvas').screenshot({ omitBackground: true })
    // Blank check: a model that loads but renders invisible still gives a non-empty file.
    const { data } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let covered = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 16) covered += 1
    const coverage = covered / (data.length / 4)
    if (info.meshes === 0 || coverage < 0.02) { problems.push(`${slug}: render is blank (coverage ${(coverage * 100).toFixed(1)}%)`); continue }
    let webp = null
    for (const quality of [88, 80, 70, 60, 50]) {
      webp = await sharp(png).webp({ quality, alphaQuality: 90, effort: 6 }).toBuffer()
      if (webp.length <= STILL_BUDGET_BYTES) break
    }
    if (webp.length > STILL_BUDGET_BYTES) { problems.push(`${slug}: still is ${(webp.length / 1024).toFixed(1)} KB, over the 60 KB budget`); continue }
    fs.writeFileSync(path.join(stillsDir, `${slug}.webp`), webp)
    console.log(`${slug}: still ${(webp.length / 1024).toFixed(1)} KB, covers ${(coverage * 100).toFixed(0)}% of the frame`)
  }
} finally {
  await browser.close()
  server.close()
}
if (problems.length) {
  for (const line of problems) console.error(`FAIL ${line}`)
  process.exit(1)
}
