// node --test scripts/tools/bidkea-assets.test.mjs
// The catalogue-validation fixtures arrive with the seed loader (it does not exist yet); this covers
// the asset build: OBJ parsing, the budget message, and the real piano export when it is present.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { MODEL_BUDGET_BYTES, buildPiece, checkBudgets, parseMtl, parseObj } from './build-bidkea-assets.mjs'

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
