#!/usr/bin/env node
// Compress Pixelmon model assets staged by build-pixelmon-models.py.
//
//   node scripts/tools/compress-pixelmon-models.mjs --jobs <jobs.ndjson> --out <cache dir>
//
// One job per input line: {"id", "kind": "glb"|"texture", "src", "sha"}.
// Output: <out>/<sha>.glb or <out>/<sha>.webp (skipped when it already exists), and one
// NDJSON result line per job on stdout:
//   {"id","file","bytes","cached", "clips":[{"name","duration"}], "bounds":{"min","max"}|null}
// clips/bounds are only present for glb jobs; bounds is the REST-pose box and is only
// meaningful for embedded (non-converted) GLBs, the converter computes its own.
// Any failed job is reported on stderr as "FAILED <id>: <reason>" and the exit code is 1.
//
// Transform chain (plan D-02): dedup, prune(keepLeaves), resample, weld, meshopt. Never
// join/flatten/instance/simplify/palette/center: they would break skins and clip targets.

import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

// @gltf-transform/functions pulls in ndarray-pixels, which bundles its OWN sharp (a different
// version, same libvips DLL name). Two sharps cannot live in one process (the second fails to
// dlopen, or the first misbehaves with "colourspace: parameter space not set"). So the entry
// process only dispatches: textures run in a child that loads the root sharp, GLBs in a child
// that loads gltf-transform. Both children share the same cache dir and write to stdout.
let gltf = null
let sharp = null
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
  gltf = { io, functions, MeshoptEncoder, PropertyType: core.PropertyType }
  return gltf
}

const MAX_TEXTURE = 512

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--') || argv[i + 1] === undefined) {
      throw new Error(`Bad arguments near ${argv[i]}`)
    }
    args[argv[i].slice(2)] = argv[i + 1]
  }
  if (!args.jobs || !args.out) throw new Error('Usage: --jobs <ndjson> --out <dir>')
  return args
}

async function readJobs(file) {
  const jobs = []
  const lines = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity })
  for await (const line of lines) {
    if (line.trim()) jobs.push(JSON.parse(line))
  }
  return jobs
}

function writeAtomic(target, data) {
  const temporary = `${target}.${process.pid}.tmp`
  fs.writeFileSync(temporary, data)
  fs.renameSync(temporary, target)
}

function clipsOf(document) {
  return document.getRoot().listAnimations().map((animation) => {
    let duration = 0
    for (const sampler of animation.listSamplers()) {
      const max = sampler.getInput()?.getMax([])
      if (max?.length) duration = Math.max(duration, max[0])
    }
    return { name: animation.getName(), duration: Number(duration.toFixed(6)) }
  })
}

function boundsOf(document, getBounds) {
  const scene = document.getRoot().getDefaultScene() ?? document.getRoot().listScenes()[0]
  if (!scene) return null
  const { min, max } = getBounds(scene)
  return Number.isFinite(min[0]) ? { min, max } : null
}

function dispatch(args) {
  let failed = false
  for (const only of ['glb', 'texture']) {
    const child = spawnSync(
      process.execPath,
      [fileURLToPath(import.meta.url), '--jobs', args.jobs, '--out', args.out, '--only', only],
      { stdio: ['ignore', 'inherit', 'inherit'] },
    )
    if (child.status !== 0) {
      // A native crash (sharp/libvips) or OOM kill exits without writing anything; say so.
      const how = child.error ? child.error.message : child.signal ? `signal ${child.signal}` : `exit ${child.status}`
      process.stderr.write(`compressor child '${only}' died (${how})\n`)
      failed = true
    }
  }
  process.exit(failed ? 1 : 0)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.only) dispatch(args)
  const jobs = (await readJobs(args.jobs)).filter((job) => job.kind === args.only)
  fs.mkdirSync(args.out, { recursive: true })
  let failed = 0
  for (const job of jobs) {
    try {
      const extension = job.kind === 'glb' ? 'glb' : 'webp'
      const file = path.join(args.out, `${job.sha}.${extension}`)
      const meta = `${file}.json`
      const result = { id: job.id, file, bytes: 0, cached: false }
      if (fs.existsSync(file) && fs.existsSync(meta)) {
        Object.assign(result, JSON.parse(fs.readFileSync(meta, 'utf8')), { file, cached: true })
      } else if (job.kind === 'texture') {
        sharp ??= (await import('sharp')).default
        let image = sharp(job.src, { failOn: 'none' })
        const info = await image.metadata()
        if (Math.max(info.width ?? 0, info.height ?? 0) > MAX_TEXTURE) {
          image = image.resize({ width: MAX_TEXTURE, height: MAX_TEXTURE, fit: 'inside', kernel: 'nearest' })
        }
        const data = await image.webp({ lossless: true, effort: 6 }).toBuffer()
        writeAtomic(file, data)
        result.bytes = data.length
        fs.writeFileSync(meta, JSON.stringify({ bytes: result.bytes }))
      } else if (job.kind === 'glb') {
        const { io, functions, MeshoptEncoder, PropertyType } = await loadGltf()
        const { dedup, getBounds, meshopt, prune, resample, textureCompress, weld } = functions
        const document = await io.read(job.src)
        const hasImages = document.getRoot().listTextures().length > 0
        const bounds = boundsOf(document, getBounds)
        const steps = [
          // Materials are NOT deduplicated: they differ only by name, which the viewer keys on.
          dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.TEXTURE] }),
          // keepAttributes MUST stay true: the base-colour texture is applied at runtime (the GLB
          // material has none), so prune would see TEXCOORD_0 as unused and strip it. Without UVs
          // every fragment samples texel (0,0), which is transparent, and alphaTest discards the
          // whole mesh: the model renders invisible with no error.
          prune({ keepLeaves: true, keepAttributes: true }),
          resample({ tolerance: 1e-4 }),
          weld(),
          meshopt({
            encoder: MeshoptEncoder,
            level: 'medium',
            quantizePosition: 14,
            quantizeNormal: 10,
            quantizeTexcoord: 12,
            quantizeWeight: 8,
            quantizationVolume: 'mesh',
          }),
        ]
        if (hasImages) {
          // Only an embedded .glb with images gets here; reuse the sharp that gltf-transform bundles.
          const nested = createRequire(import.meta.resolve('ndarray-pixels')).resolve('sharp')
          const encoder = (await import(pathToFileURL(nested).href)).default
          steps.splice(4, 0, textureCompress({ encoder, targetFormat: 'webp', lossless: true }))
        }
        const uvCount = (doc) => doc.getRoot().listMeshes()
          .flatMap((mesh) => mesh.listPrimitives())
          .filter((primitive) => primitive.getAttribute('TEXCOORD_0')).length
        const uvBefore = uvCount(document)
        await document.transform(...steps)
        // Regression guard: a primitive that lost its UVs renders invisible (see prune above).
        if (uvCount(document) < uvBefore) throw new Error('TEXCOORD_0 was stripped during compression')
        const data = await io.writeBinary(document)
        writeAtomic(file, Buffer.from(data))
        result.bytes = data.byteLength
        result.clips = clipsOf(document)
        result.bounds = bounds
        fs.writeFileSync(meta, JSON.stringify({ bytes: result.bytes, clips: result.clips, bounds }))
      } else {
        throw new Error(`Unknown job kind ${job.kind}`)
      }
      process.stdout.write(`${JSON.stringify(result)}\n`)
    } catch (error) {
      failed += 1
      process.stderr.write(`FAILED ${job.id}: ${error?.stack ?? error}\n`)
    }
  }
  process.exit(failed ? 1 : 0)
}

main().catch((error) => {
  process.stderr.write(`${error?.stack ?? error}\n`)
  process.exit(1)
})
