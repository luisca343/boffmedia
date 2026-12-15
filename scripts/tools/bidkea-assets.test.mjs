// node --test scripts/tools/bidkea-assets.test.mjs
// The asset build: OBJ parsing, the budget messages, the ambiente rules and scene composition, and the
// real piano export when it is present (piece and a one-piano scene).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  MODEL_BUDGET_BYTES,
  SCENE_BUDGET_BYTES,
  buildPiece,
  buildScene,
  checkBudgets,
  checkCatalogueFolders,
  checkSceneBudgets,
  parseMtl,
  parseObj,
  placements,
  projectToStill,
  sceneCamera,
  validateAmbientes,
} from './build-bidkea-assets.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const pianoDir = path.join(root, 'public/smartrotom/bidkea-src/piano')

test('parseObj triangulates quads and flips winding that disagrees with the normal', () => {
  const quad = [
    'usemtl m',
    'v 0 0 0', 'v 1 0 0', 'v 1 1 0', 'v 0 1 0',
    'vt 0 0', 'vt 1 0', 'vt 1 1', 'vt 0 1',
    'vn 0 0 -1', // the counter-clockwise winding above faces +z, so it must be flipped
    'f 1/1/1 2/2/1 3/3/1 4/4/1',
  ].join('\n')
  const { counts, groups } = parseObj(quad)
  assert.equal(counts.faces, 1)
  assert.equal(counts.triangles, 2)
  assert.equal(counts.flipped, 2)
  assert.equal(groups[0].position.length, 18)
})

test('checkCatalogueFolders builds one entry per slug and names every mismatch before any build', () => {
  const pieces = [
    { slug: 'piano', exportDir: 'piano' },
    { slug: 'piano-edicion', exportDir: 'piano' },
    { slug: 'sofa', exportDir: 'sofa' },
  ]
  assert.deepEqual(checkCatalogueFolders(pieces, ['piano', 'sofa']), {
    problems: [],
    build: [
      { slug: 'piano', exportDir: 'piano' },
      { slug: 'piano-edicion', exportDir: 'piano' },
      { slug: 'sofa', exportDir: 'sofa' },
    ],
  })
  const { problems, build } = checkCatalogueFolders(pieces, ['piano', 'lamp'], ['sofa', 'mesa'])
  assert.deepEqual(problems, [
    'piece sofa: no export folder bidkea-src/sofa',
    'folder bidkea-src/lamp: no catalogue piece uses it',
    'mesa: not a catalogue slug',
  ])
  assert.deepEqual(build, [])
  assert.deepEqual(checkCatalogueFolders([{ slug: 'x' }], []).problems, ['piece x: no exportDir in the catalogue'])
})

test('parseMtl reads the texture name', () => {
  assert.equal(parseMtl('newmtl a\nmap_Kd piano.png\n'), 'piano.png')
  assert.equal(parseMtl('newmtl a\n'), null)
})

test('checkBudgets names the piece and its measured size', () => {
  const over = checkBudgets([{ slug: 'sofa', bytes: 700 * 1024 }, { slug: 'lamp', bytes: 100 * 1024 }])
  assert.equal(over.length, 1)
  assert.match(over[0], /^sofa: GLB is 700\.0 KB, over the 600 KB piece budget$/)
  assert.deepEqual(checkBudgets([{ slug: 'lamp', bytes: MODEL_BUDGET_BYTES }]), [])
})

test('the piano export keeps its counts and fits the budget', { skip: !fs.existsSync(pianoDir) }, async () => {
  const { counts, glb } = await buildPiece(pianoDir)
  assert.equal(counts.vertices, 46768)
  assert.equal(counts.faces, 11692)
  assert.equal(counts.triangles, 23384)
  assert.ok(glb.length <= MODEL_BUDGET_BYTES, `piano GLB is ${glb.length} bytes`)
})

// A 2 x 1 x 2 sofa and a 1 x 1 x 1 lamp in a 4 x 3 room.
const catalogue = (ambiente) => ({
  pieces: [
    { slug: 'sofa', name: 'Sofá', description: 'd', size: { w: 2, h: 1, d: 2 }, exportDir: 'sofa' },
    { slug: 'lamp', name: 'Lámpara', description: 'd', size: { w: 1, h: 1, d: 1 }, exportDir: 'lamp' },
  ],
  ambientes: [{ slug: 'salita', name: 'Salita', description: 'd', room: { w: 4, d: 3 }, items: [{ slug: 'sofa', at: [[0, 0]] }, { slug: 'lamp', at: [[3, 0], [3, 2]] }], ...ambiente }],
})

test('validateAmbientes accepts a valid room and a stacked piece', () => {
  assert.deepEqual(validateAmbientes(catalogue()), [])
  assert.deepEqual(validateAmbientes(catalogue({ items: [{ slug: 'sofa', at: [[0, 0]] }, { slug: 'lamp', at: [[0, 0, 1]] }] })), [])
})

test('validateAmbientes names the ambiente: unknown piece, outside the room, overlap, bad room', () => {
  assert.deepEqual(validateAmbientes(catalogue({ items: [{ slug: 'mesa', at: [[0, 0]] }] })), ['ambiente salita: piece "mesa" is not in the catalogue'])
  assert.deepEqual(validateAmbientes(catalogue({ items: [{ slug: 'sofa', at: [[3, 0]] }] })), ['ambiente salita: piece "sofa" at [3, 0] is outside the room'])
  assert.deepEqual(
    validateAmbientes(catalogue({ items: [{ slug: 'sofa', at: [[0, 0]] }, { slug: 'lamp', at: [[1, 1]] }] })),
    ['ambiente salita: piece "lamp" at [1, 1] overlaps "sofa"'],
  )
  assert.deepEqual(validateAmbientes(catalogue({ room: { w: 4.5, d: 3 } })), ['ambiente salita: room w and d must be integers >= 1'])
})

test('checkSceneBudgets names the ambiente and the measured size or triangle count', () => {
  assert.deepEqual(checkSceneBudgets([{ slug: 'ok', bytes: SCENE_BUDGET_BYTES, triangles: 150_000 }]), [])
  assert.deepEqual(checkSceneBudgets([{ slug: 'big', bytes: 3 * 1024 * 1024, triangles: 150_001 }]), [
    'ambiente big: scene is 3.00 MB, over the 2.5 MB scene budget',
    'ambiente big: scene has 150001 triangles, over the 150000 triangle budget',
  ])
})

test('placements put each copy on its footprint centre, back wall at Z = room depth, rows numbered', () => {
  const { pieces, ambientes } = catalogue()
  assert.deepEqual(placements(ambientes[0], pieces), [
    { slug: 'sofa', n: 1, at: [1, 0, 2] },
    { slug: 'lamp', n: 2, at: [3.5, 0, 2.5] },
    { slug: 'lamp', n: 2, at: [3.5, 0, 0.5] },
  ])
})

test('the still camera frames the whole room and projects its centre near the middle', () => {
  const cam = sceneCamera([0, 0, 0], [4, 3, 3])
  for (const corner of [[0, 0, 0], [4, 3, 3], [4, 0, 0], [0, 3, 3]]) {
    const [u, v] = projectToStill(corner, cam)
    assert.ok(u > 0 && u < 1 && v > 0 && v < 1, `corner ${corner} projects to ${u}, ${v}`)
  }
  const [u, v] = projectToStill([2, 1.5, 1.5], cam)
  assert.ok(Math.abs(u - 0.5) < 0.01 && Math.abs(v - 0.5) < 0.01)
})

test('a one-piano scene fits the budgets and tags the piano', { skip: !fs.existsSync(pianoDir) }, async () => {
  const cat = {
    pieces: [{ slug: 'piano', name: 'Piano', description: 'd', size: { w: 3, h: 3, d: 3 }, exportDir: 'piano' }],
    ambientes: [{ slug: 'test', name: 'Test', description: 'd', room: { w: 6, d: 5 }, items: [{ slug: 'piano', at: [[1, 1]] }] }],
  }
  const scene = await buildScene(cat.ambientes[0], cat, path.dirname(pianoDir))
  assert.deepEqual(checkSceneBudgets([scene]), [])
  // The piano's 23384 triangles plus the room: 30 floor tiles, two edges and two walls.
  assert.equal(scene.triangles, 23384 + (30 + 4) * 2)
  assert.equal(scene.tags.length, 1)
  assert.deepEqual(scene.tags[0].at.filter((_, k) => k !== 1), [2.5, 2.5])
})
