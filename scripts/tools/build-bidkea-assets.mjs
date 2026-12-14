#!/usr/bin/env node
// Bidkea piece assets: Armourer's Workshop exports (OBJ + MTL + PNG) -> compressed GLB, then stills.
//
//   node scripts/tools/build-bidkea-assets.mjs [slug ...] [--src <dir>] [--out <dir>] [--no-stills]
//
// Input : public/smartrotom/bidkea-src/<slug>/  (one .obj, the .mtl it names, the .png the .mtl names)
// Output: public/smartrotom/bidkea/models/<slug>.glb and, via bidkea-stills/render.mjs, stills/<slug>.webp
//         (public/ is untracked: outputs are synced at deploy, only this script is committed).
//
// Budgets (owner Q4): a piece GLB over 600 KB fails the run naming the piece and its size. There is no
// automatic decimation. Every piece is built in memory first and nothing is written when one is over.
// Transform chain = compress-pixelmon-models.mjs minus textures (the palette PNG is tiny): dedup,
// prune(keepAttributes), resample, weld, meshopt. keepAttributes stays true: see that file.

import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export const MODEL_BUDGET_BYTES = 600 * 1024
// One block is 16 export units; the GLB is in blocks, metres-like, so the viewer's mannequin fits.
export const UNITS_PER_BLOCK = 16

/**
 * Parse an Armourer's Workshop OBJ. Returns one entry per `usemtl` run:
 * flat triangle lists (position/normal/uv per corner, no sharing) plus counts.
 * Faces of any size are fan-triangulated; the winding is flipped when it disagrees with the file's normal.
 */
export function parseObj(text) {
  const v = []
  const vt = []
  const vn = []
  const groups = new Map()
  let mtllib = null
  let current = null
  const group = (name) => {
    if (!groups.has(name)) groups.set(name, { material: name, position: [], normal: [], uv: [] })
    return groups.get(name)
  }
  let faces = 0
  let flipped = 0
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line[0] === '#') continue
    const parts = line.split(/\s+/)
    switch (parts[0]) {
      case 'v': v.push([+parts[1], +parts[2], +parts[3]]); break
      case 'vt': vt.push([+parts[1], +parts[2]]); break
      case 'vn': vn.push([+parts[1], +parts[2], +parts[3]]); break
      case 'mtllib': mtllib = parts.slice(1).join(' '); break
      case 'usemtl': current = group(parts.slice(1).join(' ')); break
      case 'f': {
        current ??= group('default')
        const corners = parts.slice(1).map((token) => {
          const [pi, ti, ni] = token.split('/').map((n) => (n ? Number(n) : 0))
          const index = (i, length) => (i < 0 ? length + i : i - 1)
          return {
            p: v[index(pi, v.length)],
            t: ti ? vt[index(ti, vt.length)] : [0, 0],
            n: ni ? vn[index(ni, vn.length)] : null,
          }
        })
        if (corners.length < 3 || corners.some((c) => !c.p)) throw new Error(`Bad face: ${line}`)
        faces += 1
        for (let i = 1; i < corners.length - 1; i += 1) {
          let tri = [corners[0], corners[i], corners[i + 1]]
          const [a, b, c] = tri.map((corner) => corner.p)
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
          const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
          const geometric = [
            e1[1] * e2[2] - e1[2] * e2[1],
            e1[2] * e2[0] - e1[0] * e2[2],
            e1[0] * e2[1] - e1[1] * e2[0],
          ]
          const declared = tri[0].n
          if (declared && geometric[0] * declared[0] + geometric[1] * declared[1] + geometric[2] * declared[2] < 0) {
            tri = [tri[0], tri[2], tri[1]]
            flipped += 1
          }
          for (const corner of tri) {
            current.position.push(...corner.p)
            const n = corner.n ?? geometric
            const nl = Math.hypot(...n) || 1
            current.normal.push(n[0] / nl, n[1] / nl, n[2] / nl)
            current.uv.push(corner.t[0], corner.t[1])
          }
        }
        break
      }
      default: break
    }
  }
  const list = [...groups.values()]
  const triangles = list.reduce((sum, g) => sum + g.position.length / 9, 0)
  return { mtllib, groups: list, counts: { vertices: v.length, faces, triangles, flipped } }
}

/** `map_Kd` file of the first material in an MTL (the AW export has one: basetexture). */
export function parseMtl(text) {
  const match = /^\s*map_Kd\s+(.+?)\s*$/m.exec(text)
  return match ? match[1] : null
}

/** Pure budget check: returns the failure lines (empty when everything fits). */
export function checkBudgets(pieces, limit = MODEL_BUDGET_BYTES) {
  return pieces
    .filter((piece) => piece.bytes > limit)
    .map((piece) => `${piece.slug}: GLB is ${(piece.bytes / 1024).toFixed(1)} KB, over the ${(limit / 1024).toFixed(0)} KB piece budget`)
}

let gltf = null
async function loadGltf() {
  if (gltf) return gltf
  const core = await import('@gltf-transform/core')
  const extensions = await import('@gltf-transform/extensions')
  const functions = await import('@gltf-transform/functions')
  const { MeshoptDecoder, MeshoptEncoder } = await import('meshoptimizer')
  await MeshoptEncoder.ready
  await MeshoptDecoder.ready
  const io = new core.NodeIO()
    .registerExtensions(extensions.ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  gltf = { core, functions, io, MeshoptEncoder }
  return gltf
}

/** Read one export folder and return { glb: Buffer, counts }. */
export async function buildPiece(dir) {
  const objName = fs.readdirSync(dir).find((f) => f.toLowerCase().endsWith('.obj'))
  if (!objName) throw new Error(`no .obj in ${dir}`)
  const parsed = parseObj(fs.readFileSync(path.join(dir, objName), 'utf8'))
  const mtlName = parsed.mtllib ?? objName.replace(/\.obj$/i, '.mtl')
  const mtlPath = path.join(dir, mtlName)
  if (!fs.existsSync(mtlPath)) throw new Error(`missing ${mtlName} in ${dir}`)
  const pngName = parseMtl(fs.readFileSync(mtlPath, 'utf8'))
  const pngPath = pngName && path.join(dir, pngName)
  if (!pngPath || !fs.existsSync(pngPath)) throw new Error(`missing texture ${pngName} in ${dir}`)

  // Bounds in export units: centre x/z on the origin and stand the piece on y = 0.
  let min = [Infinity, Infinity, Infinity]
  let max = [-Infinity, -Infinity, -Infinity]
  for (const g of parsed.groups) {
    for (let i = 0; i < g.position.length; i += 3) {
      for (let k = 0; k < 3; k += 1) {
        min[k] = Math.min(min[k], g.position[i + k])
        max[k] = Math.max(max[k], g.position[i + k])
      }
    }
  }
  const offset = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2]
  const { core, functions, io, MeshoptEncoder } = await loadGltf()
  const document = new core.Document()
  document.createBuffer()
  const texture = document.createTexture('palette').setImage(fs.readFileSync(pngPath)).setMimeType('image/png')
  const material = document.createMaterial('basetexture')
    .setBaseColorTexture(texture)
    .setAlphaMode('MASK')
    .setAlphaCutoff(0.5)
    .setMetallicFactor(0)
    .setRoughnessFactor(1)
  // Palette pixels are flat colours: sample them without smoothing.
  material.getBaseColorTextureInfo().setMagFilter(9728).setMinFilter(9728)
  const mesh = document.createMesh(path.basename(dir))
  for (const g of parsed.groups) {
    const position = new Float32Array(g.position.length)
    for (let i = 0; i < position.length; i += 3) {
      for (let k = 0; k < 3; k += 1) position[i + k] = (g.position[i + k] - offset[k]) / UNITS_PER_BLOCK
    }
    const uv = new Float32Array(g.uv.length)
    for (let i = 0; i < uv.length; i += 2) { uv[i] = g.uv[i]; uv[i + 1] = 1 - g.uv[i + 1] }
    const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(document.getRoot().listBuffers()[0])
    mesh.addPrimitive(
      document.createPrimitive()
        .setAttribute('POSITION', accessor('VEC3', position))
        .setAttribute('NORMAL', accessor('VEC3', new Float32Array(g.normal)))
        .setAttribute('TEXCOORD_0', accessor('VEC2', uv))
        .setMaterial(material),
    )
  }
  const node = document.createNode(path.basename(dir)).setMesh(mesh)
  document.createScene('piece').addChild(node)

  await document.transform(
    functions.dedup({ propertyTypes: [core.PropertyType.ACCESSOR, core.PropertyType.TEXTURE] }),
    functions.prune({ keepLeaves: true, keepAttributes: true }),
    functions.resample({ tolerance: 1e-4 }),
    functions.weld(),
    functions.meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      quantizePosition: 14,
      quantizeNormal: 10,
      quantizeTexcoord: 12,
      quantizationVolume: 'mesh',
    }),
  )
  const primitives = document.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
  if (primitives.some((p) => !p.getAttribute('TEXCOORD_0'))) throw new Error('TEXCOORD_0 was stripped during compression')
  const glb = Buffer.from(await io.writeBinary(document))
  const vertices = primitives.reduce((sum, p) => sum + p.getAttribute('POSITION').getCount(), 0)
  const size = [0, 1, 2].map((k) => (max[k] - min[k]) / UNITS_PER_BLOCK)
  return { glb, counts: { ...parsed.counts, glbVertices: vertices, sizeBlocks: size } }
}

function parseArgs(argv) {
  const args = { slugs: [], src: path.join(root, 'public/smartrotom/bidkea-src'), out: path.join(root, 'public/smartrotom/bidkea'), stills: true }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--src') args.src = path.resolve(argv[++i])
    else if (argv[i] === '--out') args.out = path.resolve(argv[++i])
    else if (argv[i] === '--no-stills') args.stills = false
    else if (argv[i].startsWith('--')) throw new Error(`Unknown option ${argv[i]}`)
    else args.slugs.push(argv[i])
  }
  return args
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!fs.existsSync(args.src)) throw new Error(`no export folder ${args.src}`)
  const slugs = args.slugs.length
    ? args.slugs
    : fs.readdirSync(args.src, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  if (!slugs.length) throw new Error(`no piece folders under ${args.src}`)

  const built = []
  for (const slug of slugs) {
    const { glb, counts } = await buildPiece(path.join(args.src, slug))
    built.push({ slug, glb, bytes: glb.length, counts })
  }
  const failures = checkBudgets(built)
  for (const piece of built) {
    const c = piece.counts
    console.log(`${piece.slug}: ${(piece.bytes / 1024).toFixed(1)} KB, ${c.triangles} triangles, ${c.glbVertices} vertices (OBJ ${c.vertices} v, ${c.faces} faces), ${c.sizeBlocks.map((n) => n.toFixed(2)).join(' x ')} blocks`)
  }
  console.log(`total: ${(built.reduce((s, p) => s + p.bytes, 0) / 1024).toFixed(1)} KB for ${built.length} piece(s)`)
  if (failures.length) {
    for (const line of failures) console.error(`FAIL ${line}`)
    console.error('Nothing written. Budgets are not raised and pieces are not decimated: send the owner a lighter export.')
    process.exit(1)
  }
  const modelsDir = path.join(args.out, 'models')
  fs.mkdirSync(modelsDir, { recursive: true })
  for (const piece of built) fs.writeFileSync(path.join(modelsDir, `${piece.slug}.glb`), piece.glb)
  console.log(`wrote ${built.length} GLB(s) to ${modelsDir}`)

  if (args.stills) {
    // The still renderer runs in its own process: sharp (webp) and gltf-transform's bundled sharp cannot share one.
    const render = path.join(root, 'scripts/tools/bidkea-stills/render.mjs')
    const child = spawnSync(process.execPath, [render, '--out', args.out, ...slugs], { stdio: 'inherit' })
    if (child.status !== 0) process.exit(child.status ?? 1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error?.stack ?? error)
    process.exit(1)
  })
}
