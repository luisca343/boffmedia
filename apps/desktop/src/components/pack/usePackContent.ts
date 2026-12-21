import { lookupBatches, preference, rememberMatch, rememberedMatch, sourceVersion } from "../../services/modVersions"
import { useCallback, useEffect, useState } from "react"

import { catalogLoaderOf } from "@boffmedia/ui"

import {
  type ContentFile,
  catalogProjectSummaries,
  curseforgeIdentify,
  curseforgeProjects,
  curseforgeVersions,
  catalogVersions,
  catalogVersionsByHashes,
  catalogVersionsByIds,
  instanceContent,
  instanceExtraFiles,
  localPackGet,
} from "../../runtime"

// Assembling one Content-tab row takes three sources, and the awkward one is
// the middle:
//
//   1. what this INSTANCE has        -> instance_content (the marker)
//   2. what the PACK declares        -> the local manifest, for files not
//                                       installed yet (a local pack that has
//                                       never been installed has no marker at
//                                       all, so this is the only source)
//   3. what the mod IS               -> Modrinth (name, icon, author)
//
// (3) needs a project id. A local manifest carries one. The marker does NOT —
// `ManagedSource::Modrinth` records only a version id — so an installed managed
// pack has to go version ids -> projects first. That extra hop is why this is a
// hook and not three inline effects.

export type ContentRow = {
  path: string
  fileName: string
  size: number
  isMod: boolean
  optional: boolean
  enabled: boolean
  installed: boolean
  /** Where the bytes came from. `manual` is the odd one out: it is not a
   *  source the pack declares at all, it is a file the player put there. */
  kind: "modrinth" | "curseforge" | "url" | "override" | "manual"
  /** True for a file found on disk that the marker does not claim. Rendered
   *  with its own badge, and deliberately never written back to the marker —
   *  that is what keeps the stale sweep off it. */
  manual?: boolean
  projectId?: string
  versionId?: string
  sha512?: string
  lockId?: string
  /** The option (feature) that owns this file, when the pack groups it under
   *  one. Its switch is then the feature's, not a per-path state. */
  feature?: { id: string; name: string }
  localOnly?: boolean
  linkable?: boolean
  restricted?: boolean
  /** Display name: the project's title when we know it, else the filename. */
  name: string
  iconUrl?: string
  author?: string
  versionLabel?: string
  /** The loader this jar was built for, when it is NOT the pack's own — in
   *  practice "fabric" on a NeoForge pack running Connector. Read straight off
   *  the manifest rather than re-derived: the alternative is one Modrinth round
   *  trip per row every time the tab opens. */
  loader?: string
  /** Set when a newer version exists for this pack's Minecraft/loader pair.
   *  `fromLabel` is absent when the pinned version is not in the project's
   *  current list for this pair (withdrawn, or built for another loader) —
   *  the review list falls back to the filename it has. */
  update?: { versionId: string; label: string; fileName: string; fromLabel?: string }
}

export type ContentCategory = "all" | "mod" | "shader" | "resourcepack" | "update"

export function categoryOf(row: ContentRow): Exclude<ContentCategory, "all" | "update"> | "other" {
  const path = row.path.toLowerCase()
  if (path.startsWith("shaderpacks/")) return "shader"
  if (path.startsWith("resourcepacks/")) return "resourcepack"
  if (row.isMod || path.startsWith("mods/")) return "mod"
  return "other"
}

/** On-disk state of a file the local manifest declares. The marker row wins;
 *  without one (a pack never installed, or a switched-off file the marker
 *  predates) the file may still be on disk, parked or not, and
 *  `instance_extra_files` is the only reader that says so. Absent from both:
 *  not installed, and wanted. */
export function declaredState(
  existing: { enabled: boolean; installed: boolean } | undefined,
  extra: { enabled: boolean } | undefined,
): { enabled: boolean; installed: boolean } {
  if (existing) return { enabled: existing.enabled, installed: existing.installed }
  if (extra) return { enabled: extra.enabled, installed: true }
  return { enabled: true, installed: false }
}

function fileNameOf(path: string): string {
  return path.split("/").filter(Boolean).pop() ?? path
}

/** Modrinth's CDN encodes the file's identity in its download URL. Packs
 *  imported before the importer learned to keep that identity (mrpack.rs
 *  `source_of`) still carry plain `url` sources; deriving the ids here is what
 *  gives those EXISTING packs names, icons and update checks without asking
 *  the player to re-import anything. */
const MODRINTH_CDN = /^https:\/\/cdn\.modrinth\.com\/data\/([^/]+)\/versions\/([^/]+)\/./

function modrinthIdsOf(url: unknown): { projectId: string; versionId: string } | null {
  if (typeof url !== "string") return null
  const match = MODRINTH_CDN.exec(url)
  return match ? { projectId: match[1], versionId: match[2] } : null
}

/** Manifest entries the marker does not know about — a pack file that has not
 *  been installed yet. Typed loosely because this is the raw manifest shape. */
type ManifestFile = {
  path: string
  fileSize: number
  sha512?: string
  source: { kind: string; projectId?: unknown; versionId?: unknown; fileId?: number; url?: unknown }
  /** Present only for a jar built for a different loader than the pack's — a
   *  Fabric mod running through Sinytra Connector. */
  loader?: string
}

/** Names, authors and icons resolved on an earlier visit, so a reopened pack
 *  shows titles straight away instead of jar names for a second. */
type CachedMeta = { name: string; author?: string; iconUrl?: string }
const META_PREFIX = "desktop:content-meta:v1:"
function readMeta(kind: string, projectId: string): CachedMeta | undefined {
  try {
    const raw = localStorage.getItem(META_PREFIX + kind + ":" + projectId)
    const meta = raw ? (JSON.parse(raw) as Partial<CachedMeta>) : undefined
    if (!meta || typeof meta.name !== "string" || !meta.name) return undefined
    return {
      name: meta.name,
      author: typeof meta.author === "string" ? meta.author : undefined,
      iconUrl: typeof meta.iconUrl === "string" && meta.iconUrl.startsWith("https://") ? meta.iconUrl : undefined,
    }
  } catch {
    return undefined
  }
}
function writeMeta(row: ContentRow) {
  if (!row.projectId || row.name === row.fileName) return
  try {
    localStorage.setItem(META_PREFIX + row.kind + ":" + row.projectId,
      JSON.stringify({ name: row.name, author: row.author, iconUrl: row.iconUrl }))
  } catch {
    /* Optional metadata cache */
  }
}

/** `refreshKey` is an outside-in refetch: the rows describe what is ON DISK, so
 *  an install that finishes elsewhere on the page silently invalidates them.
 *  A prop rather than a remount, because the tab now also holds live per-file
 *  download state that a remount would drop mid-download. */
export function usePackContent(slug: string, isLocal: boolean, active: boolean, refreshKey = 0) {
  const [rows, setRows] = useState<ContentRow[]>([])
  const [loadedSlug, setLoadedSlug] = useState<string>()
  // True until the catalogue lookups that turn jar names into titles finish.
  const [naming, setNaming] = useState(true)
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    if (!active) return
    let live = true
    setNaming(true)

    void (async () => {
     try {
      // Both reads hit the same instance directory, so there is nothing to
      // serialise them for.
      const [installed, extras] = await Promise.all([instanceContent(slug), instanceExtraFiles(slug)])
      const byPath = new Map<string, ContentRow>()

      const push = (row: ContentRow) => {
        const key = row.path.toLowerCase()
        // A declared file takes precedence over a matching manual entry.
        if (!byPath.has(key)) byPath.set(key, row)
      }

      const disk = new Map(
        installed.map((file) => {
          const row = rowOf(file)
          return [row.path.toLowerCase(), row] as const
        }),
      )

      // A local pack's manifest is the authority on what the pack CONTAINS;
      // without this a freshly built pack shows an empty Content tab until its
      // first install.
      const extraByPath = new Map(extras.map((extra) => [extra.path.replace(/\\/g, "/").toLowerCase(), extra]))
      const manifest = isLocal ? await localPackGet(slug).catch(() => null) : null
      if (!manifest?.version?.files) {
        disk.forEach(push)
      } else {
        for (const raw of (manifest?.version?.files ?? []) as unknown as ManifestFile[]) {
          const path = raw.path.replace(/\\/g, "/")
          const existing = disk.get(path.toLowerCase())
          const state = declaredState(existing, extraByPath.get(path.toLowerCase()))
          const derived = raw.source?.kind === "url" ? modrinthIdsOf(raw.source.url) : null
          const lockId = sourceVersion(raw.source, raw.sha512)
          const linkable = raw.source.kind !== "curseforge" && !!lockId?.startsWith("sha512:")
          const custom = linkable ? preference(slug, lockId) : undefined
          const match = linkable && custom !== "local" ? custom ?? rememberedMatch(lockId) : undefined
          push({
            sha512: raw.sha512, lockId, linkable, localOnly: custom === "local", restricted: match?.restricted,
            path,
            fileName: fileNameOf(path),
            size: raw.fileSize ?? 0,
            isMod: path.toLowerCase().startsWith("mods/"),
            optional: existing?.optional ?? false,
            enabled: state.enabled,
            installed: state.installed,
            kind: derived || match ? match?.provider ?? "modrinth" : ((raw.source?.kind ?? "url") as ContentRow["kind"]),
            projectId:
              raw.source?.projectId === undefined
                ? (match?.projectId ?? derived?.projectId)
                : String(raw.source.projectId),
            versionId: raw.source.kind === "curseforge" && raw.source.fileId ? String(raw.source.fileId) :
              raw.source?.versionId === undefined
                ? (match?.versionId ?? derived?.versionId)
                : String(raw.source.versionId),
            name: fileNameOf(path),
            loader: raw.loader,
          })
        }
      }

      // Hand-dropped files, pushed LAST so anything the pack declares keeps its
      // own row: `push` is first-wins, and a pack file that happens to sit on
      // disk is a pack file, not a manual one.
      //
      // One batched hash lookup turns filenames into mods. Without it a row
      // reading "journeymap-neoforge-1.21.1-6.0.0.jar" sits next to managed rows
      // showing a title, an icon and an author, and looks like a defect rather
      // than a feature.
      if (extras.length > 0) {
        for (const extra of extras) {
          const path = extra.path.replace(/\\/g, "/")

          push({
            path,
            fileName: fileNameOf(path),
            size: extra.size,
            isMod: path.toLowerCase().startsWith("mods/"),
            optional: false,
            enabled: extra.enabled,
            // Found by walking the directory, so it is on disk by definition.
            installed: true,
            kind: "manual",
            manual: true,
            name: fileNameOf(path),
          })
        }
      }

      if (!live) return
      let list = [...byPath.values()]
      // Archive icons and file controls work before the first network response.
      setRows(previous => {
        const known = new Map(previous.filter(row => row.projectId && row.name !== row.fileName)
          .map(row => [row.kind + ":" + row.projectId, row]))
        return list.map(row => {
          const meta = row.projectId &&
            (known.get(row.kind + ":" + row.projectId) ?? readMeta(row.kind, row.projectId))
          return meta ? { ...row, name: meta.name, iconUrl: meta.iconUrl, author: meta.author } : row
        })
      })
      setLoadedSlug(slug)
      list = await autoIdentify(list)
      if (!live) return
      const hashes = new Map(
        extras.map((extra) => [extra.path.replace(/\\/g, "/"), extra.sha512?.toLowerCase()]),
      )
      const versionsByHash = await lookupBatches(
        [...hashes.values()].filter((h): h is string => !!h),
        catalogVersionsByHashes,
      )
      const identified = new Map(versionsByHash.map((v) => [v.sha512?.toLowerCase(), v]))
      list = list.map((row) => {
        const hash = hashes.get(row.path)
        const match = row.manual && hash ? identified.get(hash) : undefined
        return match
          ? { ...row, projectId: match.projectId, versionId: match.fileId, versionLabel: match.versionNumber }
          : row
      })
      if (!live) return

      // The marker records a version id and no project, and the manifest no
      // version number, so one batch fills both: the missing project ids and
      // the version label the list shows instead of the jar name.
      const unlabelled = list
        .filter((r) => r.kind === "modrinth" && r.versionId && (!r.projectId || !r.versionLabel))
        .map((r) => r.versionId as string)
      if (unlabelled.length > 0) {
        const versions = await lookupBatches(unlabelled, catalogVersionsByIds)
        const byId = new Map(versions.map((version) => [version.fileId, version]))
        list = list.map((r) => {
          const version = r.kind === "modrinth" && r.versionId ? byId.get(r.versionId) : undefined
          if (!version) return r
          // Only `catalog_versions_by_ids` fills projectId — it is the one
          // lookup that starts from a version rather than from a project.
          return {
            ...r,
            projectId: r.projectId ?? version.projectId,
            versionLabel: r.versionLabel ?? version.versionNumber,
          }
        })
      }

      if (!live) return
      const projectIds = [
        ...new Set(
          list
            .filter((r) => r.kind !== "curseforge")
            .map((r) => r.projectId)
            .filter(Boolean),
        ),
      ] as string[]
      const cfIds = list.flatMap(r => r.kind === "curseforge" && r.projectId ? [r.projectId] : [])
      if (cfIds.length) {
        const hits = await lookupBatches(cfIds, curseforgeProjects)
        list = enrichCurseForge(list, hits)
      }
      if (projectIds.length > 0) {
        const summaries = await lookupBatches(projectIds, catalogProjectSummaries)
        const meta = new Map(summaries.map((s) => [s.projectId, s]))
        list = list.map((r) => {
          if (!r.projectId || r.kind === "curseforge") return r
          const hit = meta.get(r.projectId)
          const key = "desktop:modrinth-art:" + r.projectId
          let iconUrl = hit?.iconUrl
          try {
            if (iconUrl) localStorage.setItem(key, iconUrl)
            else if (!hit) {
              const saved = localStorage.getItem(key)
              if (saved?.startsWith("https://cdn.modrinth.com/")) iconUrl = saved
            }
          } catch {
            /* Optional metadata cache */
          }
          return { ...r, name: hit?.name ?? r.name, iconUrl, author: hit?.author }
        })
      }

      if (live) {
        // Merge metadata only. Toggles, downloads and update checks may have
        // completed while these network requests were pending.
        const enriched = new Map(list.map((row) => [row.path, row]))
        list.forEach(writeMeta)
        setRows((current) =>
          current.map((row) => {
            const meta = enriched.get(row.path)
            if (!meta || row.localOnly || row.lockId !== meta.lockId ||
                (row.projectId && row.projectId !== meta.projectId)) return row
            return {
              ...row,
              kind: meta.projectId ? meta.kind : row.kind,
              projectId: meta.projectId ?? row.projectId,
              versionId: meta.versionId ?? row.versionId,
              versionLabel: meta.versionLabel ?? row.versionLabel,
              name: meta.name,
              iconUrl: meta.iconUrl,
              author: meta.author,
            }
          }),
        )
      }
     } finally {
      if (live) setNaming(false)
     }
    })()

    return () => {
      live = false
    }
  }, [slug, isLocal, active, nonce, refreshKey])

  return { rows, loading: loadedSlug !== slug, naming, reload, setRows }
}

function rowOf(file: ContentFile): ContentRow {
  const path = file.path.replace(/\\/g, "/")
  const kind = file.source.kind as ContentRow["kind"]
  // Same derivation as the manifest pass: an instance installed from a
  // pre-`source_of` import carries `url` markers for what are really
  // Modrinth files.
  const derived = file.source.kind === "url" ? modrinthIdsOf(file.source.url) : null
  return {
    path,
    fileName: fileNameOf(path),
    size: file.size,
    isMod: file.isMod,
    optional: file.optional,
    enabled: file.enabled,
    installed: file.installed,
    kind: derived ? "modrinth" : kind,
    lockId: file.source.kind === "override" ? sourceVersion(file.source, file.source.sha512) : undefined,
    versionId: file.source.kind === "modrinth" ? file.source.versionId : derived?.versionId,
    projectId: file.source.kind === "curseforge" ? String(file.source.projectId) : derived?.projectId,
    name: fileNameOf(path),
  }
}

export function needsMatch(row: ContentRow) {
  return !row.localOnly && !row.manual && row.isMod && row.kind !== "curseforge" && !row.projectId &&
    !!row.lockId?.startsWith("sha512:")
}

// Exact hashes only. Leave the source and lock untouched and keep CurseForge
// fallback exclusive to explicit lookups. Offline batches retain their rows.
export async function autoIdentify(rows: ContentRow[]): Promise<ContentRow[]> {
  const hashes = rows.filter(needsMatch).map(row => row.lockId!.slice(7))
  const files = await lookupBatches(hashes, catalogVersionsByHashes)
  const matches = new Map(files.map(file => [file.sha512?.toLowerCase(), file]))
  return rows.map(row => {
    if (!needsMatch(row)) return row
    const file = matches.get(row.lockId!.slice(7))
    if (!file?.projectId || !file.fileId) return row
    const match = { projectId: file.projectId, versionId: file.fileId, provider: "modrinth" as const }
    rememberMatch(row.lockId!, match)
    return { ...row, kind: match.provider, projectId: match.projectId,
      versionId: match.versionId, versionLabel: file.versionNumber }
  })
}

function enrichCurseForge(rows: ContentRow[], hits: Awaited<ReturnType<typeof curseforgeProjects>>) {
  const projects = new Map(hits.map(hit => [String(hit.projectId), hit]))
  return rows.map(row => {
    const hit = row.kind === "curseforge" && row.projectId ? projects.get(row.projectId) : undefined
    return hit ? { ...row, name: hit.name, iconUrl: hit.iconUrl, author: hit.author } : row
  })
}

export async function identifyRows(rows: ContentRow[], slug?: string, fallbackFailed?: () => void) {
  const hashes = rows.filter(needsMatch).map(row => row.lockId!.slice(7))
  const files = await lookupBatches(hashes, batch => catalogVersionsByHashes(batch, true), true)
  const matches = new Map(files.map(file => [file.sha512?.toLowerCase(), file]))
  const missed = hashes.filter(hash => !matches.get(hash)?.projectId)
  const other = slug ? await lookupBatches(missed, batch =>
    curseforgeIdentify(slug, batch).catch(() => { fallbackFailed?.(); return [] })) : []
  const cf = new Map(other.map(file => [file.sha512, file]))
  const result = rows.map((row): ContentRow => {
    if (!needsMatch(row)) return row
    const hash = row.lockId!.slice(7)
    const fallback = cf.get(hash)
    const file = fallback ?? matches.get(hash)
    if (!file?.projectId || !file.fileId) return row
    const provider = fallback ? "curseforge" as const : "modrinth" as const
    const match = { projectId: file.projectId, versionId: file.fileId, provider,
      restricted: fallback ? !fallback.downloadable : undefined }
    rememberMatch(row.lockId!, match)
    return { ...row, projectId: match.projectId, versionId: match.versionId, restricted: match.restricted,
      kind: provider, versionLabel: fallback?.displayName ?? matches.get(hash)?.versionNumber }
  })
  if (!other.length) return result
  return enrichCurseForge(result, await lookupBatches(other.map(f => f.projectId), curseforgeProjects))
}

export async function compatibleVersions(row: ContentRow, minecraft: string, loader: string | null) {
  if (!row.projectId || !minecraft) throw Error("Missing version filters")
  const target = row.loader || loader || ""
  const filter = target === "fabric" || target === "quilt" ? target : catalogLoaderOf(target)
  const versions = row.kind === "curseforge"
    ? await curseforgeVersions(row.projectId, minecraft, filter)
    : await catalogVersions(row.projectId, {
    gameVersion: minecraft,
    loader: categoryOf(row) === "mod" ? filter : undefined,
  }, true)
  return versions
    .sort((a,b) => Date.parse(b.datePublished) - Date.parse(a.datePublished))
}

export async function findUpdates(rows: ContentRow[], minecraft: string, loader: string | null,
  onProgress?: (done: number, total: number) => void) {
  const found = new Map<string, ContentRow["update"]>()
  const manualPaths = new Set<string>()
  const queue = rows.filter(r => !r.manual && !r.localOnly && (r.kind === "modrinth" || r.kind === "curseforge") && r.projectId && r.versionId)
  const failedPaths = new Set<string>()
  // Why a lookup failed, when the backend said (e.g. cf_unavailable). Session only:
  // ContentTab shows it on the row so a check can say "CurseForge is down".
  const failureCodes = new Map<string, string>()
  const unavailablePaths = new Set<string>()
  const total = queue.length
  let done = 0
  let checked = 0
  onProgress?.(0, total)
  async function worker() {
    for (let row = queue.shift(); row; row = queue.shift()) {
      try {
        const versions = await compatibleVersions(row, minecraft, loader)
        const current = versions.find(v => v.fileId === row?.versionId)
        if (!current) {
          // A missing baseline cannot establish direction. Allow manual selection only.
          unavailablePaths.add(row.path)
          continue
        }
        checked++
        const allowed = (v: (typeof versions)[number]) => v.releaseType === "release" ||
          v.releaseType === current.releaseType ||
          (current.releaseType === "alpha" && v.releaseType === "beta")
        const offerOf = (v: (typeof versions)[number]) => ({
          versionId: v.fileId,
          label: v.versionNumber ?? v.displayName,
          fileName: v.fileName,
          fromLabel: current.versionNumber ?? current.displayName,
        })
        const newer = (v: (typeof versions)[number] | undefined) =>
          !!v && Date.parse(v.datePublished) > Date.parse(current.datePublished)
        const candidate = versions.find(v => v.downloadable !== false && allowed(v))
        if (newer(candidate)) {
          found.set(row.path, offerOf(candidate!))
          continue
        }
        // The newest match is restricted and nothing newer can be downloaded: manual download.
        const best = versions.find(allowed)
        if (best && best.downloadable === false && newer(best)) manualPaths.add(row.path)
      } catch (err) {
        failedPaths.add(row.path)
        const code = (err as { code?: unknown } | null | undefined)?.code
        if (typeof code === "string" && code) failureCodes.set(row.path, code)
      } finally {
        onProgress?.(++done, total)
      }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return { found, manualPaths, checked, failed: failedPaths.size, unavailable: unavailablePaths.size, failedPaths,
    failureCodes, unavailablePaths }
}
