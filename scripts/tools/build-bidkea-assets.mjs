#!/usr/bin/env node
// Bidkea piece assets: Armourer's Workshop exports (OBJ + MTL + PNG) -> compressed GLB, then stills.
//
//   node scripts/tools/build-bidkea-assets.mjs [slug ...] [--src <dir>] [--out <dir>] [--catalogue <file>]
//                                               [--no-stills] [--no-scenes]
//
// Input : public/smartrotom/bidkea-src/<exportDir>/  (one .obj, the .mtl it names, the .png the .mtl names);
//         every catalogue piece needs its folder and every folder a piece, checked before any build
//         apps/api/src/seed/bidkea/catalogue.json (ambientes: room size and where each piece stands)
// Output: public/smartrotom/bidkea/models/<slug>.glb and, via bidkea-stills/render.mjs, stills/<slug>.webp;
//         per ambiente scenes/<ambiente>.glb + scenes/<ambiente>.webp, and the manifest ambientes.json
//         the web reads (public/ is untracked: outputs are synced at deploy, only this script is committed).
//
// Ambientes (RF-55): one baked scene per ambiente, composed here from the real piece models at the
// catalogue positions, plus a procedural floor and two walls. Nothing is composed at runtime. A scene
// over 2.5 MB or 150k triangles fails the run naming the ambiente and the measured size, as does an
// unknown piece, a piece outside the room or two pieces overlapping.
//
// Budgets (owner Q4): a piece GLB over 600 KB fails the run naming the piece and its size. There is no
// automatic decimation. Every piece is built in memory first and nothing is written when one is over.
// Transform chain = compress-pixelmon-models.mjs minus textures (the palette PNG is tiny): dedup,
// prune(keepAttributes), resample, weld, meshopt. keepAttributes stays true: see that file.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export const MODEL_BUDGET_BYTES = 600 * 1024
// One block is 16 export units; the GLB is in blocks, metres-like, so the viewer's mannequin fits.
export const UNITS_PER_BLOCK = 16
export const SCENE_BUDGET_BYTES = 2.5 * 1024 * 1024
export const SCENE_BUDGET_TRIANGLES = 150_000
/**
 * The scene still's camera = ModelViewer's opening view (packages/tools/pokemon/src/ModelViewer.tsx:
 * CAMERA_DIRECTION, fov 38, FIT_MARGIN), so the still and the live scene line up when one fades into
 * the other. The room is built with its two walls on the far side of that direction.
 */
export const SCENE_CAMERA = { direction: [1.5, 1.1, -3.4], fov: 38, margin: 1.1, width: 960, height: 640 }
const WALL_MIN_HEIGHT = 3
const FLOOR_THICKNESS = 0.25
const TAG_LIFT = 0.35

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

/** Pure scene budget check: one line per ambiente over 2.5 MB or 150k triangles. */
export function checkSceneBudgets(scenes, bytes = SCENE_BUDGET_BYTES, triangles = SCENE_BUDGET_TRIANGLES) {
  const lines = []
  for (const scene of scenes) {
    if (scene.bytes > bytes) lines.push(`ambiente ${scene.slug}: scene is ${(scene.bytes / 1024 / 1024).toFixed(2)} MB, over the ${(bytes / 1024 / 1024).toFixed(1)} MB scene budget`)
    if (scene.triangles > triangles) lines.push(`ambiente ${scene.slug}: scene has ${scene.triangles} triangles, over the ${triangles} triangle budget`)
  }
  return lines
}

/**
 * The catalogue's pieces against the export folders, checked before anything is built (RF-42): a
 * piece whose exportDir has no folder, a folder no piece uses and a requested slug the catalogue does
 * not list are each named. `build` is one entry per catalogue slug to build (several slugs may share
 * one export folder: each gets its own GLB and still, named by slug as the web asks for them).
 */
export function checkCatalogueFolders(pieces, folders, requested = []) {
  const problems = []
  const present = new Set(folders)
  const used = new Set()
  for (const piece of pieces) {
    if (typeof piece?.exportDir !== 'string' || !piece.exportDir) {
      problems.push(`piece ${piece?.slug ?? '?'}: no exportDir in the catalogue`)
      continue
    }
    used.add(piece.exportDir)
    if (!present.has(piece.exportDir)) problems.push(`piece ${piece.slug}: no export folder bidkea-src/${piece.exportDir}`)
  }
  for (const folder of folders) {
    if (!used.has(folder)) problems.push(`folder bidkea-src/${folder}: no catalogue piece uses it`)
  }
  const bySlug = new Map(pieces.map((piece) => [piece.slug, piece]))
  for (const slug of requested) if (!bySlug.has(slug)) problems.push(`${slug}: not a catalogue slug`)
  const chosen = requested.length ? requested.filter((slug) => bySlug.has(slug)).map((slug) => bySlug.get(slug)) : pieces
  const build = chosen
    .filter((piece) => present.has(piece?.exportDir))
    .map((piece) => ({ slug: piece.slug, exportDir: piece.exportDir }))
  return { problems, build }
}

const whole = (n) => Number.isInteger(n) && n >= 0
const positive = (n) => Number.isInteger(n) && n >= 1

/**
 * The catalogue's ambientes checked against its pieces (the seed loader applies the same rules):
 * returns one line per problem, naming the ambiente; empty when all can be built.
 */
export function validateAmbientes(catalogue) {
  const pieces = new Map((catalogue.pieces ?? []).map((piece) => [piece.slug, piece]))
  const problems = []
  for (const [i, a] of (catalogue.ambientes ?? []).entries()) {
    const name = `ambiente ${a?.slug ?? `#${i + 1}`}`
    if (!positive(a?.room?.w) || !positive(a?.room?.d)) { problems.push(`${name}: room w and d must be integers >= 1`); continue }
    if (!Array.isArray(a.items) || a.items.length === 0) { problems.push(`${name}: items must list at least one piece`); continue }
    const boxes = []
    for (const item of a.items) {
      const piece = pieces.get(item?.slug)
      if (!piece) { problems.push(`${name}: piece "${item?.slug}" is not in the catalogue`); continue }
      for (const at of item.at ?? []) {
        const where = `${name}: piece "${item.slug}" at [${Array.isArray(at) ? at.join(', ') : '?'}]`
        if (!Array.isArray(at) || at.length < 2 || at.length > 3 || !at.every(whole)) { problems.push(`${where}: a position is [x, z] or [x, z, y] in whole blocks`); continue }
        const [x, z, y = 0] = at
        const { w, h, d } = piece.size
        if (x + w > a.room.w || z + d > a.room.d) { problems.push(`${where} is outside the room`); continue }
        const box = { slug: item.slug, lo: [x, y, z], hi: [x + w, y + h, z + d] }
        const hit = boxes.find((o) => [0, 1, 2].every((k) => box.lo[k] < o.hi[k] && o.lo[k] < box.hi[k]))
        if (hit) problems.push(`${where} overlaps "${hit.slug}"`)
        boxes.push(box)
      }
    }
  }
  return problems
}

/**
 * Where every copy stands in scene (GLB) space: x runs along the back wall, z away from it, y up, in
 * blocks. Room x, z count from the corner where the walls meet; the back wall sits at Z = room.d.
 * Rows are numbered in catalogue order (one row per piece, its copies share the number).
 */
export function placements(ambiente, pieces) {
  const bySlug = new Map(pieces.map((piece) => [piece.slug, piece]))
  const out = []
  ambiente.items.forEach((item, row) => {
    const { w, d } = bySlug.get(item.slug).size
    for (const [x, z, y = 0] of item.at) out.push({ slug: item.slug, n: row + 1, at: [x + w / 2, y, ambiente.room.d - (z + d / 2)] })
  })
  return out
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/** A look-at camera's view basis (three's convention: it looks down its own -z). */
function viewBasis(position, target) {
  const z = unit(sub(position, target))
  const x = unit(cross([0, 1, 0], z))
  return { x, y: cross(z, x), z }
}

/**
 * The still camera for a box: ModelViewer's exact box fit (project the 8 corners from the camera
 * direction, take the nearest distance that keeps them all in the frustum, add the margin).
 */
export function sceneCamera(min, max, camera = SCENE_CAMERA) {
  const center = [0, 1, 2].map((k) => (min[k] + max[k]) / 2)
  const dir = unit(camera.direction)
  const basis = viewBasis(dir, [0, 0, 0])
  const tanV = Math.tan((camera.fov * Math.PI) / 360)
  const tanH = tanV * (camera.width / camera.height)
  let distance = 0
  for (let i = 0; i < 8; i += 1) {
    const c = sub([i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]], center)
    const toward = dot(c, basis.z)
    distance = Math.max(distance, toward + Math.abs(dot(c, basis.x)) / tanH, toward + Math.abs(dot(c, basis.y)) / tanV)
  }
  distance *= camera.margin
  return { position: center.map((v, k) => v + dir[k] * distance), target: center, fov: camera.fov, width: camera.width, height: camera.height }
}

/** A scene point as a fraction of the still (0..1 from the left and the top). */
export function projectToStill(point, cam) {
  const basis = viewBasis(cam.position, cam.target)
  const rel = sub(point, cam.position)
  const depth = -dot(rel, basis.z)
  const tanV = Math.tan((cam.fov * Math.PI) / 360)
  const ndcX = dot(rel, basis.x) / depth / (tanV * (cam.width / cam.height))
  const ndcY = dot(rel, basis.y) / depth / tanV
  return [+((ndcX + 1) / 2).toFixed(4), +((1 - ndcY) / 2).toFixed(4)]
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
  gltf = { core, extensions, functions, io, MeshoptEncoder }
  return gltf
}

/** One export folder parsed: the OBJ triangles, the palette PNG and the size in blocks. */
function readExport(dir) {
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
  const sizeBlocks = [0, 1, 2].map((k) => (max[k] - min[k]) / UNITS_PER_BLOCK)
  return { parsed, png: fs.readFileSync(pngPath), offset, sizeBlocks }
}

const accessorIn = (document, type, array) =>
  document.createAccessor().setType(type).setArray(array).setBuffer(document.getRoot().listBuffers()[0])

/** Adds a piece's mesh (palette material, blocks, centred, standing on y = 0) to a document. */
function addPieceMesh(document, name, source) {
  const { parsed, png, offset } = source
  const texture = document.createTexture(`${name}-palette`).setImage(png).setMimeType('image/png')
  const material = document.createMaterial(`${name}-basetexture`)
    .setBaseColorTexture(texture)
    .setAlphaMode('MASK')
    .setAlphaCutoff(0.5)
    .setMetallicFactor(0)
    .setRoughnessFactor(1)
  // Palette pixels are flat colours: sample them without smoothing.
  material.getBaseColorTextureInfo().setMagFilter(9728).setMinFilter(9728)
  const mesh = document.createMesh(name)
  for (const g of parsed.groups) {
    const position = new Float32Array(g.position.length)
    for (let i = 0; i < position.length; i += 3) {
      for (let k = 0; k < 3; k += 1) position[i + k] = (g.position[i + k] - offset[k]) / UNITS_PER_BLOCK
    }
    const uv = new Float32Array(g.uv.length)
    for (let i = 0; i < uv.length; i += 2) { uv[i] = g.uv[i]; uv[i + 1] = 1 - g.uv[i + 1] }
    mesh.addPrimitive(
      document.createPrimitive()
        .setAttribute('POSITION', accessorIn(document, 'VEC3', position))
        .setAttribute('NORMAL', accessorIn(document, 'VEC3', new Float32Array(g.normal)))
        .setAttribute('TEXCOORD_0', accessorIn(document, 'VEC2', uv))
        .setMaterial(material),
    )
  }
  return mesh
}

/** The compress-pixelmon-models chain. `volume` is 'mesh' for one piece, 'scene' for a scene whose meshes are instanced. */
async function compress(document, volume) {
  const { core, functions, MeshoptEncoder } = await loadGltf()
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
      quantizationVolume: volume,
    }),
  )
  const primitives = document.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
  if (primitives.some((p) => p.getMaterial()?.getBaseColorTexture() && !p.getAttribute('TEXCOORD_0'))) {
    throw new Error('TEXCOORD_0 was stripped during compression')
  }
  return primitives
}

/** Read one export folder and return { glb: Buffer, counts }. */
export async function buildPiece(dir) {
  const source = readExport(dir)
  const { core, io } = await loadGltf()
  const document = new core.Document()
  document.createBuffer()
  const mesh = addPieceMesh(document, path.basename(dir), source)
  const node = document.createNode(path.basename(dir)).setMesh(mesh)
  document.createScene('piece').addChild(node)
  const primitives = await compress(document, 'mesh')
  const glb = Buffer.from(await io.writeBinary(document))
  const vertices = primitives.reduce((sum, p) => sum + p.getAttribute('POSITION').getCount(), 0)
  return { glb, counts: { ...source.parsed.counts, glbVertices: vertices, sizeBlocks: source.sizeBlocks } }
}

/** sRGB hex to the linear RGB glTF factors and vertex colours expect. */
function linear(hex) {
  return [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i + 1, i + 3), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
}

const ROOM_COLOURS = { floorA: '#E4CFA2', floorB: '#D8BF8D', edge: '#BFA374', back: '#F3EADB', side: '#DED3C1' }

/**
 * The procedural room: a floor of block tiles in two woods (so the blocks read as a scale), its
 * front and right edges, the back wall at Z = d and the side wall at X = 0. Every face is
 * one-sided and faces into the room, so orbiting behind a wall sees through it.
 */
async function addRoomMesh(document, room, height) {
  const position = []
  const normal = []
  const color = []
  const quad = (p, u, v, rgb) => {
    const n = unit(cross(u, v))
    const at = (a, b) => [p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b, p[2] + u[2] * a + v[2] * b]
    for (const corner of [at(0, 0), at(1, 0), at(1, 1), at(0, 0), at(1, 1), at(0, 1)]) {
      position.push(...corner)
      normal.push(...n)
      color.push(...rgb, 1)
    }
  }
  const [a, b, edge, back, side] = ['floorA', 'floorB', 'edge', 'back', 'side'].map((k) => linear(ROOM_COLOURS[k]))
  for (let x = 0; x < room.w; x += 1) {
    for (let z = 0; z < room.d; z += 1) quad([x, 0, z], [0, 0, 1], [1, 0, 0], (x + z) % 2 ? b : a)
  }
  const t = FLOOR_THICKNESS
  quad([0, -t, 0], [room.w, 0, 0], [0, t, 0], edge) // front edge, faces -Z
  quad([room.w, -t, 0], [0, t, 0], [0, 0, room.d], edge) // right edge, faces +X
  quad([0, 0, room.d], [0, height, 0], [room.w, 0, 0], back) // back wall, faces -Z
  quad([0, 0, 0], [0, height, 0], [0, 0, room.d], side) // side wall, faces +X
  // Unlit: the room keeps its flat paper-and-wood colours whatever side the light comes from.
  const { extensions } = await loadGltf()
  const unlit = document.createExtension(extensions.KHRMaterialsUnlit)
  const material = document.createMaterial('room').setMetallicFactor(0).setRoughnessFactor(1)
    .setExtension('KHR_materials_unlit', unlit.createUnlit())
  const primitive = document.createPrimitive()
    .setAttribute('POSITION', accessorIn(document, 'VEC3', new Float32Array(position)))
    .setAttribute('NORMAL', accessorIn(document, 'VEC3', new Float32Array(normal)))
    .setAttribute('COLOR_0', accessorIn(document, 'VEC4', new Float32Array(color)))
    .setMaterial(material)
  return document.createMesh('room').addPrimitive(primitive)
}

/**
 * Bakes one ambiente: each distinct piece's mesh once, instanced by one node per copy at its
 * position, plus the room. Returns the GLB, its measured size and rendered triangles, the bounds
 * and the numbered tag points (just above each copy).
 */
export async function buildScene(ambiente, catalogue, srcDir) {
  const { core, io } = await loadGltf()
  const document = new core.Document()
  document.createBuffer()
  const scene = document.createScene(ambiente.slug)
  const sources = new Map()
  const meshes = new Map()
  for (const item of ambiente.items) {
    if (meshes.has(item.slug)) continue
    const piece = catalogue.pieces.find((p) => p.slug === item.slug)
    const source = readExport(path.join(srcDir, piece.exportDir))
    sources.set(item.slug, source)
    meshes.set(item.slug, addPieceMesh(document, item.slug, source))
  }
  const placed = placements(ambiente, catalogue.pieces)
  let top = 0
  const tags = placed.map((p) => {
    const height = sources.get(p.slug).sizeBlocks[1]
    top = Math.max(top, p.at[1] + height)
    scene.addChild(document.createNode(`${p.slug}-${p.n}`).setTranslation(p.at).setMesh(meshes.get(p.slug)))
    return { n: p.n, slug: p.slug, at: [p.at[0], +(p.at[1] + height + TAG_LIFT).toFixed(3), p.at[2]] }
  })
  const height = Math.max(WALL_MIN_HEIGHT, Math.ceil(top))
  scene.addChild(document.createNode('room').setMesh(await addRoomMesh(document, ambiente.room, height)))
  await compress(document, 'scene')
  const glb = Buffer.from(await io.writeBinary(document))
  let triangles = 0
  scene.traverse((node) => {
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      triangles += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3
    }
  })
  const bounds = { min: [0, -FLOOR_THICKNESS, 0], max: [ambiente.room.w, height, ambiente.room.d] }
  return { slug: ambiente.slug, glb, bytes: glb.length, triangles, bounds, tags }
}

/** The manifest row the web reads for one ambiente (names are the file's, for pieces gone from the catalogue). */
export function manifestEntry(ambiente, catalogue, scene, camera) {
  const bySlug = new Map(catalogue.pieces.map((p) => [p.slug, p]))
  return {
    slug: ambiente.slug,
    name: ambiente.name,
    description: ambiente.description,
    featured: ambiente.featured === true,
    room: ambiente.room,
    rows: ambiente.items.map((item, i) => ({
      n: i + 1,
      slug: item.slug,
      name: bySlug.get(item.slug).name,
      description: bySlug.get(item.slug).description,
      qty: item.at.length,
    })),
    tags: scene.tags.map((tag) => ({ ...tag, still: projectToStill(tag.at, camera) })),
    bounds: scene.bounds,
    still: { width: camera.width, height: camera.height },
    bytes: scene.bytes,
    triangles: scene.triangles,
  }
}

function parseArgs(argv) {
  const args = {
    slugs: [],
    src: path.join(root, 'public/smartrotom/bidkea-src'),
    out: path.join(root, 'public/smartrotom/bidkea'),
    catalogue: path.join(root, 'apps/api/src/seed/bidkea/catalogue.json'),
    stills: true,
    scenes: true,
  }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--src') args.src = path.resolve(argv[++i])
    else if (argv[i] === '--out') args.out = path.resolve(argv[++i])
    else if (argv[i] === '--catalogue') args.catalogue = path.resolve(argv[++i])
    else if (argv[i] === '--no-stills') args.stills = false
    else if (argv[i] === '--no-scenes') args.scenes = false
    else if (argv[i].startsWith('--')) throw new Error(`Unknown option ${argv[i]}`)
    else args.slugs.push(argv[i])
  }
  return args
}

/** Removes the staging folder, prints the failures and exits: nothing reached `--out`. */
function stop(lines, why, staging) {
  for (const line of lines) console.error(`FAIL ${line}`)
  console.error(why)
  if (staging) fs.rmSync(staging, { recursive: true, force: true })
  process.exit(1)
}

/** Copies every file of `from` into `to` (created): the staged GLBs and stills, once all passed. */
function publish(from, to) {
  if (!fs.existsSync(from)) return 0
  fs.mkdirSync(to, { recursive: true })
  const files = fs.readdirSync(from)
  for (const file of files) fs.copyFileSync(path.join(from, file), path.join(to, file))
  return files.length
}

/** Renders the stills of `--out`-shaped `dir` (models/ or scenes/); false when one failed its budget or is blank. */
function renderStills(dir, extra) {
  const render = path.join(root, 'scripts/tools/bidkea-stills/render.mjs')
  const child = spawnSync(process.execPath, [render, '--out', dir, ...extra], { stdio: 'inherit' })
  return child.status === 0
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!fs.existsSync(args.src)) throw new Error(`no export folder ${args.src}`)
  // Catalogue first: every piece needs its folder and every folder a piece, before any build (RF-42).
  const catalogue = JSON.parse(fs.readFileSync(args.catalogue, 'utf8'))
  const folders = fs.readdirSync(args.src, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  const { problems, build } = checkCatalogueFolders(catalogue.pieces ?? [], folders, args.slugs)
  if (problems.length) stop(problems, 'Nothing built. Make the catalogue file and the export folders agree.')
  if (!build.length) throw new Error(`no catalogue piece to build under ${args.src}`)

  const built = []
  const byFolder = new Map()
  for (const { slug, exportDir } of build) {
    if (!byFolder.has(exportDir)) byFolder.set(exportDir, await buildPiece(path.join(args.src, exportDir)))
    const { glb, counts } = byFolder.get(exportDir)
    built.push({ slug, glb, bytes: glb.length, counts })
  }
  const failures = checkBudgets(built)
  for (const piece of built) {
    const c = piece.counts
    console.log(`${piece.slug}: ${(piece.bytes / 1024).toFixed(1)} KB, ${c.triangles} triangles, ${c.glbVertices} vertices (OBJ ${c.vertices} v, ${c.faces} faces), ${c.sizeBlocks.map((n) => n.toFixed(2)).join(' x ')} blocks`)
  }
  console.log(`total: ${(built.reduce((s, p) => s + p.bytes, 0) / 1024).toFixed(1)} KB for ${built.length} piece(s)`)
  if (failures.length) {
    stop(failures, 'Nothing written. Budgets are not raised and pieces are not decimated: send the owner a lighter export.')
  }

  // GLBs and stills are staged first and copied to --out only once every still fits its budget, so
  // a failed still never leaves new GLBs beside old stills (RF-42).
  const staging = args.stills ? fs.mkdtempSync(path.join(os.tmpdir(), 'bidkea-assets-')) : null
  const modelsDir = path.join(staging ?? args.out, 'models')
  fs.mkdirSync(modelsDir, { recursive: true })
  for (const piece of built) fs.writeFileSync(path.join(modelsDir, `${piece.slug}.glb`), piece.glb)
  if (staging) {
    // The still renderer runs in its own process: sharp (webp) and gltf-transform's bundled sharp cannot share one.
    if (!renderStills(staging, built.map((piece) => piece.slug))) {
      stop([], 'Nothing written: a still failed (see above).', staging)
    }
    publish(modelsDir, path.join(args.out, 'models'))
    publish(path.join(staging, 'stills'), path.join(args.out, 'stills'))
    fs.rmSync(staging, { recursive: true, force: true })
  }
  console.log(`wrote ${built.length} GLB(s)${args.stills ? ' and their stills' : ''} to ${args.out}`)

  if (args.scenes) await buildScenes(args, catalogue)
}

/** Every ambiente of the catalogue: validate, bake, check budgets, then write scenes, stills and the manifest. */
async function buildScenes(args, catalogue) {
  const ambientes = catalogue.ambientes ?? []
  const problems = validateAmbientes(catalogue)
  if (problems.length) stop(problems, 'No scene written. Fix the ambientes in the catalogue file.')
  const scenes = []
  for (const ambiente of ambientes) scenes.push(await buildScene(ambiente, catalogue, args.src))
  for (const scene of scenes) {
    console.log(`ambiente ${scene.slug}: scene ${(scene.bytes / 1024).toFixed(1)} KB, ${scene.triangles} triangles, ${scene.tags.length} piece(s)`)
  }
  const failures = checkSceneBudgets(scenes)
  if (failures.length) {
    stop(failures, 'No scene written. Budgets are not raised: take pieces out of the ambiente or send lighter exports.')
  }
  // Staged like the pieces: scenes and their stills reach --out only once every still passed.
  const staging = args.stills && scenes.length ? fs.mkdtempSync(path.join(os.tmpdir(), 'bidkea-scenes-')) : null
  const scenesDir = path.join(staging ?? args.out, 'scenes')
  fs.mkdirSync(scenesDir, { recursive: true })
  const manifest = []
  const renders = []
  for (const [i, scene] of scenes.entries()) {
    fs.writeFileSync(path.join(scenesDir, `${scene.slug}.glb`), scene.glb)
    const camera = sceneCamera(scene.bounds.min, scene.bounds.max)
    manifest.push(manifestEntry(ambientes[i], catalogue, scene, camera))
    renders.push({ slug: scene.slug, camera })
  }
  if (staging) {
    if (!renderStills(staging, ['--scenes', JSON.stringify(renders)])) {
      stop([], 'No scene written: a scene still failed (see above).', staging)
    }
    publish(scenesDir, path.join(args.out, 'scenes'))
    fs.rmSync(staging, { recursive: true, force: true })
  }
  // Written last: the web only learns about an ambiente once its scene and still exist.
  const file = path.join(args.out, 'ambientes.json')
  const header = 'Generated by scripts/tools/build-bidkea-assets.mjs from apps/api/src/seed/bidkea/catalogue.json. Do not edit.'
  fs.writeFileSync(file, `${JSON.stringify({ $comment: header, ambientes: manifest }, null, 2)}\n`)
  console.log(`wrote ${scenes.length} scene(s) to ${scenesDir} and ${file}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error?.stack ?? error)
    process.exit(1)
  })
}
