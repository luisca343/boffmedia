// Pixelmon 3D model catalog (manifest v2). Host-agnostic: the host owns the base
// URL and passes it in through `resolve`; nothing here reads the environment.

export const modelsRoot = "/smartrotom/models/v2"
export const modelIndexPath = `${modelsRoot}/index.json`

export type Vec3 = readonly [number, number, number]

export interface ModelBounds {
  min: Vec3
  max: Vec3
  center: Vec3
  radius: number
}

export interface ModelClip {
  /** Normalised key (idle, walk, special_1...). Hosts resolve the label from it. */
  key: string
  /** The GLB animation name, untouched. */
  name: string
  duration: number
  /** null only when fps_source is "embedded" (GLB keyframe times, no source fps). */
  fps: number | null
  fps_source: string
  raw?: boolean
}

export interface ModelPart {
  /** Path under /smartrotom/models/v2/assets/ */
  glb: string
  /** Path under /smartrotom/models/v2/assets/ or null when the GLB carries its own texture. */
  tex: string | null
  opacity: number
  /** Radians around Y applied to the part root. */
  yaw: number
}

export interface ModelEntry {
  form: string
  gender: string
  palette: string
  parts: ModelPart[]
  bounds: ModelBounds
  clips: ModelClip[]
}

export interface SpeciesShard {
  version: 2
  dex: number
  entries: ModelEntry[]
}

export interface ModelIndex {
  version: 2
  built: string
  /** dex number (as string) -> 8 hex char shard hash. */
  species: Record<string, string>
}

export interface ModelVariantQuery {
  form: string
  gender: string
  palette: string
}

export interface ModelCatalog {
  /** Resolves null on any HTTP, parse or validation failure, or when the species has no models. */
  species(dex: number): Promise<SpeciesShard | null>
}

const assetPattern = /^\/smartrotom\/models\/v2\/assets\/[a-f0-9]{24}\.(glb|webp)$/
const shardPattern = /^\/smartrotom\/models\/v2\/species\/\d{1,5}\.[a-f0-9]{8}\.json$/

export const isModelAssetPath = (path: unknown): path is string =>
  typeof path === "string" && assetPattern.test(path)

export const modelShardPath = (dex: number, hash: string) => `${modelsRoot}/species/${dex}.${hash}.json`

export function modelVariantKey(entry: ModelVariantQuery, dex?: number): string {
  return JSON.stringify([dex ?? null, entry.form, entry.gender, entry.palette])
}

const isFinitePositive = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0
const isVec3 = (value: unknown): value is Vec3 =>
  Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === "number" && Number.isFinite(n))

function isPart(value: unknown): value is ModelPart {
  if (!value || typeof value !== "object") return false
  const part = value as Partial<ModelPart>
  return typeof part.glb === "string" && assetPattern.test(part.glb) && part.glb.endsWith(".glb") &&
    (part.tex === null || (typeof part.tex === "string" && assetPattern.test(part.tex) && part.tex.endsWith(".webp"))) &&
    typeof part.opacity === "number" && part.opacity >= 0 && part.opacity <= 1 &&
    typeof part.yaw === "number" && Number.isFinite(part.yaw)
}

function isBounds(value: unknown): value is ModelBounds {
  if (!value || typeof value !== "object") return false
  const bounds = value as Partial<ModelBounds>
  return isVec3(bounds.min) && isVec3(bounds.max) && isVec3(bounds.center) && isFinitePositive(bounds.radius)
}

function isClip(value: unknown): value is ModelClip {
  if (!value || typeof value !== "object") return false
  const clip = value as Partial<ModelClip>
  return typeof clip.key === "string" && clip.key.length > 0 && typeof clip.name === "string" &&
    typeof clip.duration === "number" && Number.isFinite(clip.duration) && clip.duration >= 0 &&
    typeof clip.fps_source === "string" &&
    (clip.fps === null ? clip.fps_source === "embedded" : isFinitePositive(clip.fps)) &&
    (clip.raw === undefined || typeof clip.raw === "boolean")
}

function isEntry(value: unknown): value is ModelEntry {
  if (!value || typeof value !== "object") return false
  const entry = value as Partial<ModelEntry>
  return typeof entry.form === "string" && typeof entry.gender === "string" && typeof entry.palette === "string" &&
    Array.isArray(entry.parts) && entry.parts.length > 0 && entry.parts.every(isPart) &&
    isBounds(entry.bounds) && Array.isArray(entry.clips) && entry.clips.every(isClip)
}

function isIndex(value: unknown): value is ModelIndex {
  if (!value || typeof value !== "object") return false
  const index = value as Partial<ModelIndex>
  if (index.version !== 2 || !index.species || typeof index.species !== "object") return false
  return Object.entries(index.species).every(([dex, hash]) =>
    /^\d{1,5}$/.test(dex) && typeof hash === "string" && /^[a-f0-9]{8}$/.test(hash))
}

function isShard(value: unknown, dex: number): value is SpeciesShard {
  if (!value || typeof value !== "object") return false
  const shard = value as Partial<SpeciesShard>
  return shard.version === 2 && shard.dex === dex && Array.isArray(shard.entries) && shard.entries.every(isEntry)
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Model catalog HTTP ${response.status}`)
  return response.json()
}

/**
 * `resolve` maps a root-relative path (modelIndexPath, modelShardPath(...), asset paths)
 * to a fetchable URL. Fetches the index once and exactly one shard per species;
 * failures are never cached.
 */
export function createModelCatalog(resolve: (path: string) => string): ModelCatalog {
  let indexPromise: Promise<ModelIndex> | null = null
  const shards = new Map<number, Promise<SpeciesShard | null>>()

  const loadIndex = () => {
    if (indexPromise) return indexPromise
    const pending = fetchJson(resolve(modelIndexPath)).then((payload) => {
      if (!isIndex(payload)) throw new Error("Invalid Pokémon model index")
      return payload
    })
    indexPromise = pending
    pending.catch(() => {
      if (indexPromise === pending) indexPromise = null
    })
    return pending
  }

  return {
    species(dex) {
      const cached = shards.get(dex)
      if (cached) return cached
      const pending = (async () => {
        if (!Number.isInteger(dex) || dex < 0) return null
        const index = await loadIndex()
        const hash = index.species[String(dex)]
        // A species without models is a valid, stable answer: cache the null.
        if (!hash) return null
        const path = modelShardPath(dex, hash)
        if (!shardPattern.test(path)) return null
        const payload = await fetchJson(resolve(path))
        if (!isShard(payload, dex)) throw new Error("Invalid Pokémon model shard")
        return payload
      })()
      const settled = pending.catch(() => {
        if (shards.get(dex) === settled) shards.delete(dex)
        return null
      })
      shards.set(dex, settled)
      return settled
    },
  }
}

/** Exact match, then the same form/palette with gender ALL, then null. */
export function findVariant(shard: SpeciesShard | null | undefined, query: ModelVariantQuery): ModelEntry | null {
  if (!shard) return null
  const exact = shard.entries.find((entry) =>
    entry.form === query.form && entry.gender === query.gender && entry.palette === query.palette)
  if (exact) return exact
  return shard.entries.find((entry) =>
    entry.form === query.form && entry.gender === "ALL" && entry.palette === query.palette) ?? null
}

const preloaded = new Set<string>()

/**
 * Warms the HTTP cache with a variant's GLBs and textures, so a later ModelViewer load reads them
 * locally. Assets are content-addressed and served immutable, so this is safe to call eagerly
 * (hover, focus, idle). Each URL is requested at most once per page; failures are ignored —
 * the viewer will retry and report them itself.
 */
export function preloadModelAssets(entry: Pick<ModelEntry, "parts">, resolve: (path: string) => string): void {
  if (typeof fetch !== "function") return
  for (const part of entry.parts) {
    for (const path of [part.glb, part.tex]) {
      if (!path) continue
      const url = resolve(path)
      if (preloaded.has(url)) continue
      preloaded.add(url)
      fetch(url).then((response) => response.arrayBuffer()).catch(() => preloaded.delete(url))
    }
  }
}
