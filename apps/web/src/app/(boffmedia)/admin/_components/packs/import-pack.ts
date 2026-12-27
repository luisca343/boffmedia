import JSZip from "jszip"
import { PacksService, type PackLoader } from "@/services/api/boffmedia/packsService"
import type { OptionalGroup } from "@boffmedia/ui"
import type { FileEnv, SelectedMod } from "./mod-selector"
import {
  type OnUploadState,
  overrideFileEntry,
  uploadOverrideBlob,
  uploadPercent,
} from "./upload-blob"

// Importing an existing pack archive. Two formats, and they differ in the one
// way that matters here: a .mrpack lists sha512 + size + download URL for every
// mod, so nothing has to be downloaded; a CurseForge zip lists only project and
// file ids, so every entry costs a server-side download to be hashed.
//
// A .mrpack exported by Boffmedia App also carries the pack's own manifest
// under `boffmedia:manifest`, and that copy wins: it keeps every source as it
// is (a CurseForge mod stays a CurseForge reference), where the standard index
// can only say "this URL" and has to carry CurseForge jars as embedded bytes.

export type ImportResult = {
  name: string
  minecraft: string
  loader: PackLoader | ""
  loaderVersion: string
  mods: SelectedMod[]
  /** Entries the archive named but that could not be turned into a manifest
   *  entry — never silently dropped. */
  skipped: string[]
  /** Files whose bytes did not reach the server. The pack is missing them. */
  failed: FailedUpload[]
  optionalGroups?: OptionalGroup[]
  runtime?: { memoryMib?: number; jvmArgs?: string[] }
}

/** `message` is the server's reason, absent when the connection failed. */
export type FailedUpload = { path: string; message?: string }

interface MrpackIndex {
  name?: string
  versionId?: string
  dependencies?: Record<string, string>
  files?: {
    path?: string
    hashes?: { sha512?: string }
    downloads?: string[]
    fileSize?: number
    env?: { client?: string; server?: string }
  }[]
}

/** The part of a Boffmedia pack manifest the importer reads. */
export interface BoffmediaManifest {
  pack?: { name?: string }
  version?: {
    name?: string
    dependencies?: Record<string, string>
    files?: {
      path?: string
      sha512?: string
      fileSize?: number
      env?: Partial<FileEnv>
      loader?: string
      source?: {
        kind?: string
        projectId?: string | number
        versionId?: string
        fileId?: number
        url?: string
        blobSha512?: string
      }
    }[]
    worlds?: { folder?: string }[]
    optionalGroups?: OptionalGroup[]
    runtime?: { memoryMib?: number; jvmArgs?: string[] }
  }
}

/** A manifest `override` file: its bytes travel in the archive (or are
 *  already on the server) and are uploaded before the entry can be used. */
export type PendingOverride = {
  path: string
  blobSha512: string
  fileSize: number
  loader?: string
  env?: FileEnv
}

const samePath = (path: string) => path.toLowerCase().replace(/\\/g, "/")

/** The groups that still make sense for the files that made it across: the API
 *  refuses a feature naming a path the version does not contain. */
export function groupsForFiles(groups: OptionalGroup[], paths: string[]): OptionalGroup[] {
  const present = new Set(paths.map(samePath))
  const kept = groups
    .map((group) => ({
      ...group,
      features: group.features.filter((f) => f.paths.every((p) => present.has(samePath(p)))),
    }))
    .filter((group) => group.features.length > 0)
  const ids = new Set(kept.flatMap((group) => group.features.map((f) => f.id)))
  return kept.map((group) => ({
    ...group,
    features: group.features.map((f) =>
      f.requires ? { ...f, requires: f.requires.filter((id) => ids.has(id)) } : f,
    ),
  }))
}

/** Splits a Boffmedia manifest into entries usable as they are, overrides that
 *  still need their bytes uploaded, and what cannot be imported here. Pure, so
 *  the mapping is testable without the network. */
export function boffmediaEntries(manifest: BoffmediaManifest): {
  mods: SelectedMod[]
  overrides: PendingOverride[]
  skipped: string[]
} {
  const mods: SelectedMod[] = []
  const overrides: PendingOverride[] = []
  const skipped: string[] = []

  for (const file of manifest.version?.files ?? []) {
    // Same rule as the plain .mrpack path: client-unsupported is dead weight.
    if (file.env?.client === "unsupported") continue
    const source = file.source
    if (!file.path || !file.sha512 || !source?.kind) {
      skipped.push(file.path ?? "?")
      continue
    }
    const fileName = file.path.split("/").pop() ?? file.path
    const env: FileEnv | undefined = file.env && {
      client: file.env.client ?? "required",
      server: file.env.server ?? "required",
    }
    const common = {
      path: file.path,
      sha512: file.sha512,
      fileSize: file.fileSize ?? 0,
      name: fileName,
      fileName,
      ...(file.loader ? { loader: file.loader as SelectedMod["loader"] } : {}),
      ...(env ? { env } : {}),
    }
    if (source.kind === "modrinth" && source.projectId && source.versionId) {
      mods.push({
        ...common,
        key: `modrinth:${source.projectId}:${source.versionId}`,
        source: { kind: "modrinth", projectId: String(source.projectId), versionId: source.versionId },
        platform: "modrinth",
        projectId: String(source.projectId),
      })
    } else if (source.kind === "curseforge" && source.projectId && source.fileId) {
      mods.push({
        ...common,
        key: `curseforge:${source.projectId}:${source.fileId}`,
        source: { kind: "curseforge", projectId: Number(source.projectId), fileId: source.fileId },
        platform: "curseforge",
        projectId: String(source.projectId),
      })
    } else if (source.kind === "url" && source.url) {
      mods.push({ ...common, key: `url:${source.url}`, source: { kind: "url", url: source.url }, platform: "url" })
    } else if (source.kind === "override" && source.blobSha512) {
      overrides.push({
        path: file.path,
        blobSha512: source.blobSha512.toLowerCase(),
        fileSize: file.fileSize ?? 0,
        ...(file.loader ? { loader: file.loader } : {}),
        ...(env ? { env } : {}),
      })
    } else {
      // user-provided and patched belong to the emulator editor, not this list.
      skipped.push(file.path)
    }
  }
  // Bundled worlds go through their own editor; their files in the archive are
  // not pack files and are not uploaded as such.
  for (const world of manifest.version?.worlds ?? []) skipped.push(`saves/${world.folder ?? "?"}`)

  return { mods, overrides, skipped }
}

interface CurseforgeManifest {
  name?: string
  version?: string
  minecraft?: {
    version?: string
    modLoaders?: { id?: string; primary?: boolean }[]
  }
  files?: { projectID?: number; fileID?: number; required?: boolean }[]
  overrides?: string
}

const LOADER_KEYS: PackLoader[] = ["forge", "neoforge", "fabric-loader", "quilt-loader"]

/** CurseForge writes the loader as one string, "neoforge-21.4.30". */
function splitCurseforgeLoader(id: string): { loader: PackLoader | ""; version: string } {
  const dash = id.indexOf("-")
  if (dash < 0) return { loader: "", version: "" }
  const head = id.slice(0, dash)
  const version = id.slice(dash + 1)
  const loader: PackLoader | "" =
    head === "forge" || head === "neoforge"
      ? head
      : head === "fabric"
        ? "fabric-loader"
        : head === "quilt"
          ? "quilt-loader"
          : ""
  return { loader, version }
}

function stripOverridePrefix(path: string): string | null {
  for (const prefix of ["overrides/", "client-overrides/"]) {
    if (path.startsWith(prefix)) return path.slice(prefix.length)
  }
  // server-overrides/ belongs to a server install and must NOT ship to players.
  return null
}

export async function parsePackArchive(
  file: File,
  onProgress: (message: string) => void,
): Promise<ImportResult | { error: string }> {
  const zip = await JSZip.loadAsync(file).catch(() => null)
  if (!zip) return { error: "notAZip" }

  const mrpack = zip.file("modrinth.index.json")
  const curseforge = zip.file("manifest.json")
  if (mrpack) {
    const index = JSON.parse(await mrpack.async("string")) as MrpackIndex & {
      "boffmedia:manifest"?: BoffmediaManifest
    }
    const own = index["boffmedia:manifest"]
    if (own) return importBoffmedia(zip, own, onProgress)
    return importMrpack(zip, mrpack, onProgress)
  }
  if (curseforge) return importCurseforge(zip, curseforge, onProgress)
  return { error: "unknownFormat" }
}

async function importMrpack(
  zip: JSZip,
  indexFile: JSZip.JSZipObject,
  onProgress: (message: string) => void,
): Promise<ImportResult | { error: string }> {
  const index = JSON.parse(await indexFile.async("string")) as MrpackIndex
  const deps = index.dependencies ?? {}
  const loader = LOADER_KEYS.find((key) => deps[key]) ?? ""

  const mods: SelectedMod[] = []
  const skipped: string[] = []

  for (const entry of index.files ?? []) {
    const url = entry.downloads?.[0]
    const sha512 = entry.hashes?.sha512
    // A client-unsupported file is dead weight in a client pack.
    if (entry.env?.client === "unsupported") continue
    if (!entry.path || !url || !sha512) {
      skipped.push(entry.path ?? "?")
      continue
    }
    mods.push({
      // The archive already carries the hash the manifest needs, so this skips
      // the resolve round-trip entirely.
      key: `url:${url}`,
      path: entry.path,
      sha512,
      fileSize: entry.fileSize ?? 0,
      source: { kind: "url", url },
      name: entry.path.split("/").pop() ?? entry.path,
      platform: "url",
      fileName: entry.path.split("/").pop() ?? entry.path,
    })
  }

  const failed: FailedUpload[] = []
  const overrides = await uploadOverrides(zip, onProgress, failed)
  return {
    name: index.name ?? index.versionId ?? "",
    minecraft: deps.minecraft ?? "",
    loader,
    loaderVersion: loader ? (deps[loader] ?? "") : "",
    mods: [...mods, ...overrides],
    skipped,
    failed,
  }
}

async function importBoffmedia(
  zip: JSZip,
  manifest: BoffmediaManifest,
  onProgress: (message: string) => void,
): Promise<ImportResult> {
  const { mods, overrides, skipped } = boffmediaEntries(manifest)
  const deps = manifest.version?.dependencies ?? {}
  const loader = LOADER_KEYS.find((key) => deps[key]) ?? ""

  const uploaded: SelectedMod[] = []
  const failed: FailedUpload[] = []
  for (const [index, entry] of overrides.entries()) {
    const label = `${index + 1}/${overrides.length} · ${entry.path}`
    onProgress(label)
    const fileName = entry.path.split("/").pop() ?? entry.path
    const bytes = zip.file(`overrides/${entry.path}`) ?? zip.file(`client-overrides/${entry.path}`)
    let sha512 = entry.blobSha512
    let fileSize = entry.fileSize
    if (bytes) {
      const result = await uploadOverrideBlob(
        await bytes.async("blob"),
        fileProgress(label, onProgress),
      )
      if (!result.ok) {
        failed.push({ path: entry.path, message: result.message })
        continue
      }
      sha512 = result.sha512
      fileSize = result.fileSize
    } else {
      // Not in the archive: usable only if the server already holds the blob.
      const status = await PacksService.blobStatus(entry.blobSha512).catch(() => null)
      if (!status?.success || !status.data?.present) {
        failed.push({ path: entry.path })
        continue
      }
    }
    const manifestEntry = overrideFileEntry(entry.path, sha512, fileSize)
    uploaded.push({
      key: `override:${sha512}:${entry.path}`,
      path: manifestEntry.path,
      sha512: manifestEntry.sha512,
      fileSize: manifestEntry.fileSize,
      source: manifestEntry.source,
      name: fileName,
      platform: "override",
      fileName,
      ...(entry.loader ? { loader: entry.loader as SelectedMod["loader"] } : {}),
      ...(entry.env ? { env: entry.env } : {}),
    })
  }

  const all = [...mods, ...uploaded]
  return {
    name: manifest.pack?.name ?? manifest.version?.name ?? "",
    minecraft: deps.minecraft ?? "",
    loader,
    loaderVersion: loader ? (deps[loader] ?? "") : "",
    mods: all,
    skipped,
    failed,
    optionalGroups: groupsForFiles(
      manifest.version?.optionalGroups ?? [],
      all.map((mod) => mod.path),
    ),
    runtime: manifest.version?.runtime,
  }
}

async function importCurseforge(
  zip: JSZip,
  manifestFile: JSZip.JSZipObject,
  onProgress: (message: string) => void,
): Promise<ImportResult | { error: string }> {
  const manifest = JSON.parse(await manifestFile.async("string")) as CurseforgeManifest
  const primary =
    manifest.minecraft?.modLoaders?.find((l) => l.primary) ?? manifest.minecraft?.modLoaders?.[0]
  const { loader, version } = splitCurseforgeLoader(primary?.id ?? "")

  const mods: SelectedMod[] = []
  const skipped: string[] = []
  const files = manifest.files ?? []

  for (const [index, entry] of files.entries()) {
    if (!entry.projectID || !entry.fileID) {
      skipped.push(String(entry.projectID ?? "?"))
      continue
    }
    // Every CurseForge entry costs a full server-side download: the manifest
    // needs sha512 and CurseForge publishes only sha1/md5.
    onProgress(`${index + 1}/${files.length}`)
    const res = await PacksService.resolveFile({
      kind: "curseforge",
      projectId: entry.projectID,
      fileId: entry.fileID,
    })
    if (!res.success || !res.data) {
      skipped.push(String(entry.projectID))
      continue
    }
    const fileName = res.data.fileName
    mods.push({
      key: `curseforge:${entry.projectID}:${entry.fileID}`,
      path: `mods/${fileName}`,
      sha512: res.data.sha512,
      fileSize: res.data.fileSize,
      source: res.data.source,
      name: fileName,
      platform: "curseforge",
      fileName,
      projectId: String(entry.projectID),
    })
  }

  const failed: FailedUpload[] = []
  const overrides = await uploadOverrides(zip, onProgress, failed, manifest.overrides)
  return {
    name: manifest.name ?? manifest.version ?? "",
    minecraft: manifest.minecraft?.version ?? "",
    loader,
    loaderVersion: version,
    mods: [...mods, ...overrides],
    skipped,
    failed,
  }
}

/** Adds how much of a large file is up to the running import line. */
function fileProgress(label: string, onProgress: (message: string) => void): OnUploadState {
  return (_state, progress) => {
    if (progress !== undefined) onProgress(`${label} · ${uploadPercent(progress)}`)
  }
}

/** Everything under overrides/ is OUR bytes: it has to be uploaded as a blob
 *  before a manifest can reference it. */
async function uploadOverrides(
  zip: JSZip,
  onProgress: (message: string) => void,
  failed: FailedUpload[],
  folder?: string,
): Promise<SelectedMod[]> {
  const prefix = folder ? `${folder.replace(/\/+$/, "")}/` : null
  const entries: { path: string; zipEntry: JSZip.JSZipObject }[] = []

  zip.forEach((path, zipEntry) => {
    if (zipEntry.dir) return
    const inner = prefix
      ? path.startsWith(prefix)
        ? path.slice(prefix.length)
        : null
      : stripOverridePrefix(path)
    if (inner) entries.push({ path: inner, zipEntry })
  })

  const uploaded: SelectedMod[] = []
  for (const [index, entry] of entries.entries()) {
    const label = `${index + 1}/${entries.length} · ${entry.path}`
    onProgress(label)
    const result = await uploadOverrideBlob(
      await entry.zipEntry.async("blob"),
      fileProgress(label, onProgress),
    )
    if (!result.ok) {
      failed.push({ path: entry.path, message: result.message })
      continue
    }
    const manifestEntry = overrideFileEntry(entry.path, result.sha512, result.fileSize)
    uploaded.push({
      key: `override:${result.sha512}:${entry.path}`,
      path: manifestEntry.path,
      sha512: manifestEntry.sha512,
      fileSize: manifestEntry.fileSize,
      source: manifestEntry.source,
      name: entry.path.split("/").pop() ?? entry.path,
      platform: "override",
      fileName: entry.path.split("/").pop() ?? entry.path,
    })
  }
  return uploaded
}
