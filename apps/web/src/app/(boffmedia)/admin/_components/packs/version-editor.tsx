"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import {
  Badge,
  Banner,
  Button,
  Field,
  Icon,
  Input,
  Markdown,
  type OptionalGroup,
  OptionalGroupsEditor,
  Seg,
  Select,
  Textarea,
  toast,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { AvPanel, AvPill } from "../ui/av-kit"
import {
  type AdminPack,
  type PackLoader,
  type PackRuntimeInput,
  PacksService,
} from "@/services/api/boffmedia/packsService"
import { judgeJvmArg } from "@boffmedia/pack-schema"
import { type FailedUpload, parsePackArchive } from "./import-pack"
import { type FileEnv, ModSelector, type SelectedMod } from "./mod-selector"
import { overrideFileEntry, uploadOverrideBlob, uploadPercent } from "./upload-blob"
import { useGameVersions, useLoaderVersions } from "./use-version-meta"
import { VersionCombobox, type ComboOption } from "./version-combobox"
import { BundledWorldsEditor } from "./bundled-worlds-editor"
import {
  EMULATOR_STEPS,
  EmulatorEditor,
  type EmulatorInitial,
  type EmulatorKind,
  type EmulatorStep,
} from "./emulator-editor"
import { type BundledWorld } from "@/services/api/boffmedia/packsService"

// Cutting a version is the one authoring step the launcher cannot do for you:
// mods come from CurseForge/Modrinth by id, but configs, scripts and resource
// packs are OUR bytes and have to be uploaded before a manifest can reference
// them. The API validates the whole thing with @boffmedia/pack-schema, so
// anything malformed is rejected there rather than half-stored here.
//
// This is a full page, not a modal: the mod browser alone needs the whole
// viewport, and a wizard lets each step stay small enough to read.

const LOADERS: { value: string; label: string }[] = [
  { value: "", label: "Vanilla" },
  { value: "neoforge", label: "NeoForge" },
  { value: "forge", label: "Forge" },
  { value: "fabric-loader", label: "Fabric" },
  { value: "quilt-loader", label: "Quilt" },
]

const STEPS = ["metadata", "mods", "files", "worlds", "optional", "review"] as const
type Step = (typeof STEPS)[number]

/** Everything the EmulatorEditor produces for a version. An emulator pack has no
 *  stepped form, so its whole spec — name included — arrives in one onSave. */
type EmulatorVersionData = {
  name: string
  kind: EmulatorKind
  rom: string
  args?: string[]
  files: unknown[]
  initialFiles?: unknown[]
}

type Upload = {
  file: File
  /** Target path inside the instance, forward slashes, no leading "./". */
  path: string
  state: "pending" | "hashing" | "uploading" | "reused" | "done" | "error"
  /** How much is up, or why it failed. */
  detail?: string
}

/** `webkitRelativePath` starts at the folder the admin picked, which is almost
 *  never a path the game knows — drop that first segment and let the prefix
 *  field decide where the files actually land. */
function targetPath(file: File, prefix: string): string {
  const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath
  const inner = relative ? relative.split("/").slice(1).join("/") : file.name
  const clean = (prefix.trim().replace(/^\/+|\/+$/g, "") + "/" + (inner || file.name))
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
  return clean.replace(/\/{2,}/g, "/")
}

/** A stored manifest entry, as the API hands it back. */
type StoredFile = {
  path: string
  sha512: string
  fileSize: number
  source: { kind: string; projectId?: unknown; versionId?: unknown; fileId?: unknown }
  loader?: string
  env?: FileEnv
}

/** Turns a stored version's files back into picker rows so a clone starts from
 *  the real thing instead of an empty form. */
function toSelected(files: unknown[]): SelectedMod[] {
  return (files as StoredFile[])
    .filter((f) => f && typeof f.path === "string")
    .map((file, index) => {
      const kind = file.source?.kind
      const platform: SelectedMod["platform"] =
        kind === "curseforge" || kind === "modrinth" ? kind : kind === "url" ? "url" : "override"
      const fileName = file.path.split("/").pop() ?? file.path
      return {
        // Path-keyed: two entries of the same mod at different paths are two
        // rows, and the manifest forbids the same path twice anyway.
        key: `${kind}:${file.path}:${index}`,
        path: file.path,
        sha512: file.sha512,
        fileSize: file.fileSize,
        source: file.source,
        name: fileName,
        platform,
        fileName,
        projectId:
          file.source?.projectId !== undefined ? String(file.source.projectId) : undefined,
        // Round-trips the Connector marker so cloning a version does not quietly
        // demote its Fabric mods back to "same loader as the pack".
        loader: file.loader === "fabric" ? "fabric" : undefined,
        env: file.env,
      }
    })
}

/** Shared by both arms of the editor: an emulator version is cut through the
 *  same wizard as a Minecraft one, with its own step set. */
function StepRail<S extends string>({
  steps,
  step,
  onGo,
  reachable,
  stepValid,
  label,
}: {
  steps: readonly S[]
  step: S
  onGo: (next: S) => void
  /** next-intl cannot narrow a generic `step.${S}` key, so the caller resolves
   *  the label for its own step set. */
  label: (s: S) => string
  /** How far the form is currently valid — steps beyond it are not clickable. */
  reachable: number
  /** Whether a given step's required fields are currently valid. */
  stepValid: (s: S) => boolean
}) {
  return (
    <ol className="flex flex-wrap items-center gap-1">
      {steps.map((s, i) => {
        const current = s === step
        const done = stepValid(s) && i < steps.indexOf(step)
        const enabled = i <= reachable
        return (
          <li key={s} className="flex items-center gap-1">
            <button
              type="button"
              disabled={!enabled}
              onClick={() => onGo(s)}
              className={[
                "flex items-center gap-2 border-2 border-solid px-3 py-1.5 transition-colors duration-fast focus-edge",
                current
                  ? "border-accent bg-accent-soft text-txt"
                  : enabled
                    ? "border-transparent text-txt-dim hover:border-line-2"
                    : "border-transparent text-txt-muted opacity-50",
              ].join(" ")}
            >
              <span className="font-mono text-11">{done ? "✓" : i + 1}</span>
              <span className="font-display text-11 font-bold uppercase tracking-caps">
                {label(s)}
              </span>
            </button>
            {i < steps.length - 1 && <span className="text-txt-muted">·</span>}
          </li>
        )
      })}
    </ol>
  )
}

export function VersionEditor({
  pack,
  onClose,
  onSaved,
  sourceVersionId,
  mode = "create",
}: {
  pack: AdminPack
  /** Leaves the editor without saving. */
  onClose: () => void
  onSaved: () => void
  /** Prefill from this version: its metadata, mods and overrides. */
  sourceVersionId?: string
  /** "edit" PATCHes `sourceVersionId` in place (drafts only); "clone" prefills
   *  from it but still creates a new version. */
  mode?: "create" | "clone" | "edit"
}) {
  const t = useTranslations("admin.packs")
  const [step, setStep] = useState<Step>("metadata")
  const [name, setName] = useState("")
  const [minecraft, setMinecraft] = useState("")
  const [loader, setLoader] = useState("")
  const [loaderVersion, setLoaderVersion] = useState("")
  const [notes, setNotes] = useState("")
  const [changelog, setChangelog] = useState("")
  const [prefix, setPrefix] = useState("config")
  const [uploads, setUploads] = useState<Upload[]>([])
  const [mods, setMods] = useState<SelectedMod[]>([])
  const [worlds, setWorlds] = useState<BundledWorld[]>([])
  const [optionalGroups, setOptionalGroups] = useState<OptionalGroup[]>([])
  // Free text, split on submit: the same shape the launcher's own field uses,
  // and the same `judgeJvmArg` decides what survives on both ends.
  const [jvmMemory, setJvmMemory] = useState("")
  const [jvmArgs, setJvmArgs] = useState("")
  const [extraJson, setExtraJson] = useState("")
  const [busy, setBusy] = useState(false)
  const [showSnapshots, setShowSnapshots] = useState(false)
  const [prefilling, setPrefilling] = useState(false)
  const [importing, setImporting] = useState<string | null>(null)
  const [importFailed, setImportFailed] = useState<FailedUpload[]>([])
  // Emulator pack data
  const [emulatorData, setEmulatorData] = useState<EmulatorVersionData | null>(null)
  // Prefill for a cloned/edited emulator version. Null until the source loads;
  // the EmulatorEditor is keyed on its presence so it remounts once and seeds
  // its own state (a plain prop is frozen at mount).
  const [emuInitial, setEmuInitial] = useState<EmulatorInitial | null>(null)
  // The emulator arm runs the same wizard with its own step set — not a single
  // un-stepped form dropped into the editor, which reads as a bypass rather than
  // a first-class arm.
  const [emuStep, setEmuStep] = useState<EmulatorStep>("metadata")
  const [emuValid, setEmuValid] = useState<Record<EmulatorStep, boolean>>({
    metadata: false,
    rom: false,
    files: true,
    review: true,
  })
  const emuSubmit = useRef<(() => void) | null>(null)
  const filesRef = useRef<HTMLInputElement>(null)
  const folderRef = useRef<HTMLInputElement>(null)
  const archiveRef = useRef<HTMLInputElement>(null)

  // Changing loader or Minecraft version invalidates whatever build was chosen:
  // a Forge build for 1.21.4 is not a legal value for 1.21.5, and leaving it
  // there publishes a version that cannot install.
  const lastPair = useRef(`${loader}:${minecraft}`)

  // Prefill from an existing version. The editor is mounted per target, so this
  // runs once and cannot carry another version's files in.
  useEffect(() => {
    if (!sourceVersionId) return
    let live = true
    setPrefilling(true)
    void PacksService.versionDetail(pack.id, sourceVersionId).then((res) => {
      if (!live) return
      setPrefilling(false)
      if (!res.success || !res.data) {
        toast({ tone: "bad", title: t("cloneFailed") })
        return
      }
      const version = res.data
      const restoredName = mode === "edit" ? version.name : `${version.name}-copy`
      if (pack.gameType === "emulator") {
        // The ROM and any user-provided binaries are never stored server-side,
        // so a clone restores metadata + paths only; the author re-selects files.
        const emu = version.emulator
        const romEntry = emu
          ? (version.files as StoredFile[]).find((f) => f?.path === emu.rom)
          : undefined
        const romHint = (romEntry?.source as { hint?: string } | undefined)?.hint ?? ""
        setEmuInitial({
          name: restoredName,
          kind: emu?.kind ?? "mgba",
          romHint,
          romPath: emu?.rom ?? "roms/rom.bin",
          // Quote args carrying spaces so the editor's tokenizer round-trips them.
          args: emu?.args?.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" ") ?? "",
        })
        return
      }
      setName(restoredName)
      setMinecraft(version.minecraft ?? "")
      setLoader(version.loader ?? "")
      setLoaderVersion(version.loaderVersion ?? "")
      // Claim the pair before the reset effect sees it change, or the loader
      // build we just restored is wiped and replaced by "recommended".
      lastPair.current = `${version.loader ?? ""}:${version.minecraft ?? ""}`
      setNotes(version.notes ?? "")
      setChangelog(version.changelog ?? "")
      setMods(toSelected(version.files))
      // Restored for an edit AND a clone: the groups are the most laborious
      // part of a version to author, and a clone that dropped them would
      // silently turn every optional file back into a required one.
      setOptionalGroups((version.optionalGroups ?? []) as OptionalGroup[])
      // Restored on a clone too: a cloned version that dropped the pack's heap
      // recommendation would size every new install from the vanilla floor.
      const rt = version.runtime as PackRuntimeInput | undefined
      setJvmMemory(rt?.memoryMib ? String(rt.memoryMib) : "")
      setJvmArgs(rt?.jvmArgs?.join(" ") ?? "")
    })
    return () => {
      live = false
    }
  }, [sourceVersionId, pack.id, mode, t])

  const splitJvmArgs = useMemo(
    () => jvmArgs.split(/\s+/).filter(Boolean),
    [jvmArgs],
  )
  const rejectedJvmArgs = useMemo(
    () => splitJvmArgs.filter((a) => !judgeJvmArg(a).ok),
    [splitJvmArgs],
  )

  const { versions: gameVersions, loading: loadingGame } = useGameVersions()
  const { versions: loaderVersions, loading: loadingLoader } = useLoaderVersions(
    loader,
    minecraft.trim(),
  )

  const minecraftOptions = useMemo<ComboOption[]>(
    () =>
      gameVersions
        .filter((v) => showSnapshots || v.type === "release")
        .map((v) => ({
          value: v.id,
          meta: v.releaseTime.slice(0, 10),
          tag: v.latest ? t("tagLatest") : v.type === "snapshot" ? t("tagSnapshot") : undefined,
          tagTone: v.latest ? ("ok" as const) : ("warn" as const),
        })),
    [gameVersions, showSnapshots, t],
  )

  const loaderOptions = useMemo<ComboOption[]>(
    () =>
      loaderVersions.map((v) => ({
        value: v.version,
        tag: v.recommended ? t("tagRecommended") : v.latest ? t("tagLatest") : undefined,
        tagTone: v.recommended ? ("ok" as const) : ("info" as const),
      })),
    [loaderVersions, t],
  )

  useEffect(() => {
    const pair = `${loader}:${minecraft}`
    if (pair === lastPair.current) return
    lastPair.current = pair
    setLoaderVersion("")
  }, [loader, minecraft])

  // Prefill the recommended build so the common case is one click, not a
  // decision about which of 300 Forge builds is the right one.
  useEffect(() => {
    if (loaderVersion || loaderVersions.length === 0) return
    const pick =
      loaderVersions.find((v) => v.recommended) ??
      loaderVersions.find((v) => v.latest) ??
      loaderVersions[0]
    setLoaderVersion(pick.version)
  }, [loaderVersion, loaderVersions])

  const pick = (list: FileList | null) => {
    if (!list) return
    const added = Array.from(list).map<Upload>((file) => ({
      file,
      path: targetPath(file, prefix),
      state: "pending",
    }))
    // Keyed on the target path, not the name: two files from different folders
    // can share a name, and the manifest rejects duplicate paths anyway.
    setUploads((current) => {
      const byPath = new Map(current.map((u) => [u.path, u]))
      for (const upload of added) byPath.set(upload.path, upload)
      return [...byPath.values()]
    })
  }

  const patch = (path: string, next: Partial<Upload>) =>
    setUploads((current) => current.map((u) => (u.path === path ? { ...u, ...next } : u)))

  /** Every path this version will contain, from the three places they come
   *  from. Available before anything is uploaded because a path is decided when
   *  the file is picked, not when its bytes land — which is what lets the
   *  optional step work in the same pass as the rest of the form. */
  const candidatePaths = useMemo(() => {
    const seen = new Set<string>()
    const out: { path: string }[] = []
    const add = (path: unknown) => {
      if (typeof path !== "string" || !path) return
      const key = path.toLowerCase().replace(/\\/g, "/")
      if (seen.has(key)) return
      seen.add(key)
      out.push({ path })
    }
    for (const mod of mods) add(mod.path)
    for (const upload of uploads) add(upload.path)
    try {
      const extra: unknown = extraJson.trim() ? JSON.parse(extraJson) : []
      if (Array.isArray(extra)) for (const entry of extra) add((entry as { path?: unknown })?.path)
    } catch {
      // A malformed extra block is reported by its own field; here it just
      // contributes no paths.
    }
    return out
  }, [mods, uploads, extraJson])

  /** The paths any feature claims, normalised. Rule 2 makes these exactly the
   *  files that must be written as `env.client: "optional"`, which is what
   *  `submit` does — derived at save rather than tracked alongside, so there is
   *  one source of truth and it is the groups. */
  const optionalPaths = useMemo(
    () =>
      new Set(
        optionalGroups
          .flatMap((g) => g.features.flatMap((f) => f.paths))
          .map((p) => p.toLowerCase().replace(/\\/g, "/")),
      ),
    [optionalGroups],
  )

  // A file that already says what the server needs keeps saying it: only the
  // client half belongs to the groups.
  const envFor = (path: string, own?: FileEnv): FileEnv | undefined =>
    optionalPaths.has(path.toLowerCase().replace(/\\/g, "/"))
      ? { client: "optional", server: own?.server ?? "unsupported" }
      : own

  /** Parsed only to catch a typo before anything uploads — the authority is the
   *  API's zod pass, so this deliberately does not re-implement the schema. */
  const parseExtra = (): unknown[] | null => {
    if (!extraJson.trim()) return []
    try {
      const parsed: unknown = JSON.parse(extraJson)
      return Array.isArray(parsed) ? parsed : null
    } catch {
      return null
    }
  }

  const extraValid = parseExtra() !== null
  const metadataValid =
    name.trim().length > 0 &&
    minecraft.trim().length > 0 &&
    (!loader || loaderVersion.trim().length > 0)
  // Index of the furthest step the current input justifies reaching.
  const reachable = !metadataValid ? 0 : !extraValid ? 2 : STEPS.length - 1
  const canSubmit = metadataValid && extraValid && !busy

  /** Whether a step's required fields are currently filled in correctly. */
  const stepValid = (s: Step): boolean => {
    if (s === "metadata") return metadataValid
    if (s === "mods") return true
    if (s === "files") return extraValid
    if (s === "worlds") return true
    if (s === "review") return canSubmit
    return false
  }

  const stepIndex = STEPS.indexOf(step)
  const canAdvance = stepIndex <= reachable - 1

  const onModsChange = useCallback((next: SelectedMod[]) => setMods(next), [])

  /** Import a .mrpack or a CurseForge export zip. A CurseForge archive costs a
   *  server-side download per mod (its manifest has no sha512), so this can run
   *  for minutes on a large pack — hence the running progress line. */
  const importArchive = async (file: File | undefined) => {
    if (!file || importing) return
    setImporting(t("importReading"))
    setImportFailed([])
    try {
      const result = await parsePackArchive(file, (message) => setImporting(message))
      if ("error" in result) {
        toast({ tone: "bad", title: t(`importError.${result.error}`) })
        return
      }
      setName((current) => current || result.name)
      setMinecraft(result.minecraft)
      setLoader(result.loader)
      setLoaderVersion(result.loaderVersion)
      lastPair.current = `${result.loader}:${result.minecraft}`
      // Merged, not replaced: importing into a half-built version must not
      // silently discard what is already there.
      setMods((current) => {
        const seen = new Set(current.map((m) => m.key))
        return [...current, ...result.mods.filter((m) => !seen.has(m.key))]
      })
      const groups = result.optionalGroups ?? []
      setOptionalGroups((current) => {
        const seen = new Set(current.map((g) => g.id))
        return [...current, ...groups.filter((g) => !seen.has(g.id))]
      })
      const { memoryMib, jvmArgs: importedArgs } = result.runtime ?? {}
      if (memoryMib) setJvmMemory((current) => current || String(memoryMib))
      if (importedArgs?.length) setJvmArgs((current) => current || importedArgs.join(" "))
      setImportFailed(result.failed)
      if (result.skipped.length > 0) {
        toast({
          tone: "warn",
          title: t("importSkipped", { count: result.skipped.length }),
          msg: result.skipped.slice(0, 5).join(", "),
        })
      } else {
        toast({ tone: "ok", title: t("importDone", { count: result.mods.length }) })
      }
    } catch {
      toast({ tone: "bad", title: t("importError.failed") })
    } finally {
      setImporting(null)
    }
  }

  // `emu` is passed explicitly by the EmulatorEditor's onSave so the create fires
  // in the same tick it produces its data — reading `emulatorData` from state here
  // would see the pre-`setEmulatorData` value and submit an empty payload.
  const submit = async (emu: EmulatorVersionData | null = emulatorData) => {
    if (busy) return
    const extra = parseExtra()
    if (!extra) return
    setBusy(true)
    try {
      const overrides: unknown[] = []
      for (const upload of uploads) {
        patch(upload.path, { state: "hashing", detail: undefined })
        const result = await uploadOverrideBlob(upload.file, (state, progress) =>
          patch(upload.path, {
            state,
            detail: progress === undefined ? undefined : uploadPercent(progress),
          }),
        )
        if (!result.ok) {
          const detail = result.message ?? t("importFailedUpload")
          patch(upload.path, { state: "error", detail })
          toast({ tone: "bad", title: t("blobFailed"), msg: `${upload.path} · ${detail}` })
          return
        }
        overrides.push({
          ...(overrideFileEntry(upload.path, result.sha512, result.fileSize) as object),
          ...(envFor(upload.path) ? { env: envFor(upload.path) } : {}),
        })
        patch(upload.path, { state: result.reused ? "reused" : "done", detail: undefined })
      }

      // The mods are already resolved (sha512 + size came back from the catalog
      // resolve route), so submit does no per-mod work here.
      const modFiles = mods.map((mod) => ({
        path: mod.path,
        sha512: mod.sha512,
        fileSize: mod.fileSize,
        source: mod.source,
        // Only ever set for a jar whose loader differs from the pack's — a
        // Fabric mod running on NeoForge through Connector. Omitted otherwise,
        // which is what the schema treats as "the pack's own loader".
        ...(mod.loader ? { loader: mod.loader } : {}),
        // Rule 2: a path a feature owns must be env.client "optional", or the
        // .mrpack view disagrees with ours and the manifest is refused.
        // `server: "unsupported"` because a client-optional mod is a client
        // decision — nothing here is authored for a server install.
        ...(envFor(mod.path, mod.env) ? { env: envFor(mod.path, mod.env) } : {}),
      }))

      const payload: {
        name: string
        minecraft?: string
        loader?: PackLoader
        loaderVersion?: string
        notes?: string
        changelog?: string
        files: unknown[]
        worlds?: BundledWorld[]
        emulator?: { kind: EmulatorKind; rom: string; args?: string[] }
        initialFiles?: unknown[]
        optionalGroups?: unknown[]
        runtime?: PackRuntimeInput
      } = {
        name: (emu ? emu.name : name).trim(),
        files: [...modFiles, ...overrides, ...extra],
        worlds: worlds.length > 0 ? worlds : undefined,
      }

      // Minecraft-specific fields
      if (!emu) {
        // Omitted when empty so a pack with no optional content serialises to
        // exactly the manifest shape every existing launcher installs from.
        if (optionalGroups.length > 0) payload.optionalGroups = optionalGroups
        // Minecraft-only and omitted when empty, so a version that recommends
        // nothing serialises to exactly the shape launchers already install
        // from. Refused flags are dropped here as well as flagged above: the
        // API would reject the whole publish over one of them.
        const memoryMib = Number(jvmMemory)
        const runtime: PackRuntimeInput = {
          ...(Number.isFinite(memoryMib) && memoryMib > 0 ? { memoryMib } : {}),
          ...(splitJvmArgs.length > 0
            ? { jvmArgs: splitJvmArgs.filter((a) => judgeJvmArg(a).ok) }
            : {}),
        }
        if (Object.keys(runtime).length > 0) payload.runtime = runtime
        payload.minecraft = minecraft.trim()
        payload.loader = (loader || undefined) as PackLoader | undefined
        payload.loaderVersion = loader ? loaderVersion.trim() : undefined
        payload.notes = notes.trim() || undefined
        payload.changelog = changelog.trim() || undefined
      }

      // Emulator-specific fields
      if (emu) {
        payload.files = emu.files
        payload.emulator = {
          kind: emu.kind,
          rom: emu.rom,
          args: emu.args,
        }
        if (emu.initialFiles && emu.initialFiles.length > 0) {
          payload.initialFiles = emu.initialFiles
        }
      }
      const res =
        mode === "edit" && sourceVersionId
          ? await PacksService.updateVersion(pack.id, sourceVersionId, payload)
          : await PacksService.createVersion(pack.id, payload)
      if (!res.success) {
        toast({ tone: "bad", title: t("versionFailed"), msg: res.userMessage ?? res.message })
        return
      }
      toast({ tone: "ok", title: mode === "edit" ? t("versionUpdated") : t("versionCreated") })
      onSaved()
    } finally {
      setBusy(false)
    }
  }

  // Stays until dealt with: a pack published without one of its files installs
  // without complaint and then fails on every player's machine.
  const failedNotice = importFailed.length > 0 && (
    <Banner
      tone="bad"
      title={t("importFailedTitle", { count: importFailed.length })}
      onClose={() => setImportFailed([])}
    >
      {t("importFailedLead")}
      <span className="mt-2 flex flex-col gap-1">
        {importFailed.map((file) => (
          <span key={file.path} className="break-all">
            <span className="font-mono text-12">{file.path}</span>
            {" · "}
            {file.message ?? t("importFailedUpload")}
          </span>
        ))}
      </span>
    </Banner>
  )

  const title =
    mode === "edit" ? t("editVersion") : mode === "clone" ? t("cloneVersion") : t("newVersion")

  // Emulator packs use a dedicated editor
  const isEmulator = pack.gameType === "emulator"
  const isNonMc = pack.gameType !== "minecraft" && !isEmulator

  const emuStepIndex = EMULATOR_STEPS.indexOf(emuStep)
  // The furthest step the current input justifies reaching: the first invalid
  // one, so a half-filled form cannot skip ahead to review.
  const emuReachable = EMULATOR_STEPS.findIndex((s) => !emuValid[s]) === -1
    ? EMULATOR_STEPS.length - 1
    : EMULATOR_STEPS.findIndex((s) => !emuValid[s])

  return (
    <AvPanel
      title={title}
      icon="layers"
      className="mb-0 flex h-full min-h-0 flex-col"
      bodyClassName="flex min-h-0 flex-1 flex-col"
      aside={
        prefilling ? (
          <span className="font-mono text-11 text-txt-muted">{t("loading")}</span>
        ) : undefined
      }
    >
      {isNonMc ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 pb-16">
          <div className="flex flex-col items-center gap-3">
            <span className="grid size-16 place-items-center rounded-lg border-2 border-dashed border-line-2 bg-panel text-txt-muted">
              <Icon name="lock" size={32} />
            </span>
            <h2 className="font-display text-18 font-bold text-txt">
              {t("editorNotYetAvailable")}
            </h2>
            <p className="max-w-[50ch] text-center text-14 text-txt-dim">
              {t("editorComingSoon", { gameType: t(`gameType.${pack.gameType}`) })}
            </p>
          </div>
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
        </div>
      ) : isEmulator ? (
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <StepRail
            steps={EMULATOR_STEPS}
            step={emuStep}
            onGo={setEmuStep}
            reachable={emuReachable}
            stepValid={(s) => emuValid[s]}
            label={(s) => t(`emulatorStep.${s}`)}
          />
          <span className="font-mono text-11 text-txt-dim">
            {t("stepOf", { n: emuStepIndex + 1, total: EMULATOR_STEPS.length })}
          </span>
        </div>

        <div className="min-h-0 flex-1 bm-scroll overflow-auto pr-1">
          <EmulatorEditor
            key={emuInitial ? "prefilled" : "blank"}
            initialName={name}
            initial={emuInitial ?? undefined}
            previousKind={emuInitial?.kind}
            step={emuStep}
            onValidity={setEmuValid}
            submitRef={emuSubmit}
            onSave={(data) => {
              setName(data.name)
              setEmulatorData(data)
              void submit(data)
            }}
          />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line pt-4">
          <Button
            variant="ghost"
            icon="back"
            disabled={emuStepIndex === 0}
            onClick={() => setEmuStep(EMULATOR_STEPS[emuStepIndex - 1])}
          >
            {t("back")}
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cancel")}
            </Button>
            {emuStep === "review" ? (
              <Button
                variant="pri"
                icon="check"
                loading={busy}
                disabled={!emuValid.metadata || !emuValid.rom}
                onClick={() => emuSubmit.current?.()}
              >
                {mode === "edit" ? t("saveVersion") : t("create")}
              </Button>
            ) : (
              <Button
                variant="pri"
                icon="chevronRight"
                disabled={!emuValid[emuStep]}
                onClick={() => setEmuStep(EMULATOR_STEPS[emuStepIndex + 1])}
              >
                {t("continue")}
              </Button>
            )}
          </div>
        </div>
      </div>
      ) : (
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <StepRail
            steps={STEPS}
            step={step}
            onGo={setStep}
            reachable={reachable}
            stepValid={stepValid}
            label={(s) => t(`step.${s}`)}
          />
          <span className="font-mono text-11 text-txt-dim">
            {t("stepOf", { n: stepIndex + 1, total: STEPS.length })}
          </span>
        </div>

        {/* The step body is the only scroller, so the rail and the Back/Next
            bar stay put. Mods manages its own panes and must not double-scroll. */}
        <div
          className={cn(
            "min-h-0 flex-1",
            step === "mods" ? "flex flex-col" : "bm-scroll overflow-auto pr-1",
          )}
        >
        {step === "metadata" && (
          <div className="flex flex-col gap-5">
            <div className="flex gap-3 border border-solid border-accent-line bg-accent-soft px-4 py-4">
              <span className="grid size-8 shrink-0 place-items-center border border-solid border-accent-line bg-panel text-accent">
                <span className="font-mono text-12 font-bold">01</span>
              </span>
              <div className="min-w-0">
                <p className="font-display text-15 font-bold uppercase tracking-display text-txt">
                  {t("metadataLeadTitle")}
                </p>
                <p className="mt-1 max-w-[66ch] text-13 leading-[1.5] text-txt-dim">
                  {t("metadataLead")}
                </p>
              </div>
            </div>

            <section className="border border-solid border-line bg-panel-2 p-4">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center border border-solid border-line-2 bg-panel text-accent">
                  <Icon name="edit" size={15} />
                </span>
                <div>
                  <h3 className="font-display text-14 font-bold uppercase tracking-caps text-txt">
                    {t("versionIdentity")}
                  </h3>
                  <p className="mt-1 text-12 leading-[1.45] text-txt-dim">
                    {t("versionIdentityLead")}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                <Field label={t("versionName")} hint={t("versionNameHint")}>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="1.4.2" />
                </Field>
                <Field label={t("notes")}>
                  <Textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t("notesPlaceholder")}
                  />
                </Field>
              </div>

              <div className="mt-4 grid gap-4">
                <Field label={t("changelog")} hint={t("changelogHint")}>
                  <Textarea
                    rows={4}
                    value={changelog}
                    onChange={(e) => setChangelog(e.target.value)}
                    placeholder={t("changelogPlaceholder")}
                  />
                </Field>
              </div>
            </section>

            <section className="border border-solid border-line bg-panel-2 p-4">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center border border-solid border-line-2 bg-panel text-accent">
                  <Icon name="settings" size={15} />
                </span>
                <div>
                  <h3 className="font-display text-14 font-bold uppercase tracking-caps text-txt">
                    {t("runtimeSection")}
                  </h3>
                  <p className="mt-1 text-12 leading-[1.45] text-txt-dim">
                    {t("runtimeSectionLead")}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <Field label={t("minecraft")} hint={t("minecraftHint")}>
                  <div className="flex flex-col gap-2">
                    <VersionCombobox
                      value={minecraft}
                      onChange={setMinecraft}
                      options={minecraftOptions}
                      loading={loadingGame}
                      placeholder="1.21.4"
                    />
                    <Seg
                      value={showSnapshots ? "all" : "release"}
                      onChange={(v) => setShowSnapshots(v === "all")}
                      options={[
                        { value: "release", label: t("releasesOnly") },
                        { value: "all", label: t("includeSnapshots") },
                      ]}
                    />
                  </div>
                </Field>
                <Field label={t("loader")}>
                  <Select value={loader} options={LOADERS} onChange={setLoader} />
                </Field>
                <Field
                  label={t("loaderVersion")}
                  hint={loaderVersions.length === 0 && !loadingLoader ? t("noLoaderBuilds") : undefined}
                >
                  <VersionCombobox
                    value={loaderVersion}
                    onChange={setLoaderVersion}
                    options={loaderOptions}
                    loading={loadingLoader}
                    disabled={!loader || !minecraft.trim()}
                    placeholder="21.4.30"
                  />
                </Field>
              </div>
            </section>
            {/* A RECOMMENDATION the launcher seeds an instance with once, not a
                setting it enforces — see `runtime::seed_from_pack`. Editing it
                later cannot re-tune anyone who already installed the pack, which
                is why the lead says so rather than leaving the author to guess. */}
            <section className="border border-solid border-line bg-panel-2 p-4">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center border border-solid border-line-2 bg-panel text-accent">
                  <Icon name="sliders" size={15} />
                </span>
                <div>
                  <h3 className="font-display text-14 font-bold uppercase tracking-caps text-txt">
                    {t("jvmSection")}
                  </h3>
                  <p className="mt-1 max-w-[80ch] text-12 leading-[1.45] text-txt-dim">
                    {t("jvmSectionLead")}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-[minmax(0,0.5fr)_minmax(0,1.5fr)]">
                <Field label={t("jvmMemory")} hint={t("jvmMemoryHint")}>
                  <Input
                    type="number"
                    min={512}
                    max={65536}
                    step={512}
                    value={jvmMemory}
                    onChange={(e) => setJvmMemory(e.target.value)}
                    placeholder="8192"
                  />
                </Field>
                <Field label={t("jvmArgs")} hint={t("jvmArgsHint")}>
                  <Input
                    value={jvmArgs}
                    onChange={(e) => setJvmArgs(e.target.value)}
                    placeholder={t("jvmArgsPlaceholder")}
                  />
                </Field>
              </div>
              {/* Named, not silently dropped: the API would reject the publish
                  anyway, and finding out at submit time with a path like
                  `version.runtime.jvmArgs.3` is a worse way to learn it. */}
              {rejectedJvmArgs.length > 0 && (
                <p className="mt-3 text-12 leading-[1.45] text-bad" role="alert">
                  {t("jvmArgsRejected", { args: rejectedJvmArgs.join(" ") })}
                </p>
              )}
            </section>

            <section className="flex flex-wrap items-center gap-3 border border-dashed border-line-2 bg-panel-2 px-4 py-3">
              <span className="grid size-8 shrink-0 place-items-center border border-solid border-line-2 bg-panel text-accent">
                <Icon name="upload" size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-13 font-bold uppercase tracking-display text-txt">
                  {t("importSection")}
                </p>
                <p className="mt-1 text-12 leading-[1.4] text-txt-dim">{t("importSectionLead")}</p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                icon="upload"
                loading={importing !== null}
                disabled={importing !== null || busy}
                onClick={() => archiveRef.current?.click()}
              >
                {t("importArchive")}
              </Button>
              {importing && <span className="basis-full font-mono text-11 text-txt-muted">{importing}</span>}
              <input
                ref={archiveRef}
                type="file"
                accept=".mrpack,.zip"
                hidden
                onChange={(e) => {
                  void importArchive(e.target.files?.[0])
                  e.target.value = ""
                }}
              />
            </section>
            {failedNotice}
          </div>
        )}

        {step === "mods" && (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <p className="shrink-0 font-body text-12 text-txt-dim">{t("modsHint")}</p>
            <div className="min-h-0 flex-1">
              <ModSelector
                value={mods}
                onChange={onModsChange}
                minecraft={minecraft}
                loader={loader}
              />
            </div>
          </div>
        )}

        {step === "files" && (
          <div className="grid items-start gap-5 [grid-template-columns:repeat(auto-fit,minmax(26.25rem,1fr))]">
            <Field label={t("overrides")} hint={t("overridesHint")}>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-[13.75rem]">
                    <Field label={t("prefix")}>
                      <Input
                        value={prefix}
                        onChange={(e) => setPrefix(e.target.value)}
                        placeholder="config"
                      />
                    </Field>
                  </div>
                  <Button size="sm" icon="plus" onClick={() => filesRef.current?.click()}>
                    {t("addFiles")}
                  </Button>
                  <Button size="sm" icon="plus" onClick={() => folderRef.current?.click()}>
                    {t("addFolder")}
                  </Button>
                </div>

                <input
                  ref={filesRef}
                  type="file"
                  multiple
                  hidden
                  onChange={(e) => {
                    pick(e.target.files)
                    e.target.value = ""
                  }}
                />
                <input
                  ref={folderRef}
                  type="file"
                  hidden
                  // Not in React's typings; the attribute is what makes the browser
                  // hand back a whole tree with webkitRelativePath set.
                  {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                  onChange={(e) => {
                    pick(e.target.files)
                    e.target.value = ""
                  }}
                />

                {uploads.length > 0 && (
                  <ul className="bm-scroll flex max-h-[50vh] flex-col gap-1 overflow-auto pr-1">
                    {uploads.map((upload) => (
                      <li
                        key={upload.path}
                        className="flex items-center gap-3 border border-solid border-line bg-panel px-3 py-2"
                      >
                        <span className="truncate font-mono text-11 text-txt-muted">
                          {upload.path}
                        </span>
                        <span className="ml-auto shrink-0 font-mono text-11 text-txt-dim">
                          {Math.max(1, Math.round(upload.file.size / 1024))} KB
                        </span>
                        {upload.detail && (
                          <span
                            className={
                              upload.state === "error" ? "text-11 text-bad" : "font-mono text-11 text-txt-dim"
                            }
                          >
                            {upload.detail}
                          </span>
                        )}
                        <Badge tone={upload.state === "error" ? "bad" : "info"}>
                          {t(`uploadState.${upload.state}`)}
                        </Badge>
                        <button
                          type="button"
                          className="inline-flex min-h-6 shrink-0 items-center font-mono text-11 text-txt-dim hover:text-bad focus-ring"
                          onClick={() =>
                            setUploads((current) => current.filter((u) => u.path !== upload.path))
                          }
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Field>

            <Field
              label={t("advancedJson")}
              hint={t("advancedJsonHint")}
              error={extraValid ? undefined : t("modsInvalid")}
            >
              <Textarea
                rows={5}
                className="font-mono text-12"
                value={extraJson}
                onChange={(e) => setExtraJson(e.target.value)}
                placeholder='[{"path":"mods/sodium.jar","sha512":"…","fileSize":123,"source":{"kind":"modrinth","projectId":"AANobbMI","versionId":"…"}}]'
              />
            </Field>
          </div>
        )}

        {step === "worlds" && (
          <div className="flex flex-col gap-5">
            <div className="flex gap-3 border border-solid border-accent-line bg-accent-soft px-4 py-4">
              <span className="grid size-8 shrink-0 place-items-center border border-solid border-accent-line bg-panel text-accent">
                <span className="font-mono text-12 font-bold">04</span>
              </span>
              <div className="min-w-0">
                <p className="font-display text-15 font-bold uppercase tracking-display text-txt">
                  {t("worlds.label")}
                </p>
                <p className="mt-1 max-w-[66ch] text-13 leading-[1.5] text-txt-dim">
                  Optionally include pre-generated Minecraft worlds with this version.
                </p>
              </div>
            </div>

            <section className="border border-solid border-line bg-panel-2 p-4">
              <BundledWorldsEditor value={worlds} onChange={setWorlds} />
            </section>
          </div>
        )}

        {step === "optional" && (
          <div className="flex flex-col gap-5">
            <div className="flex gap-3 border border-solid border-accent-line bg-accent-soft px-4 py-4">
              <span className="grid size-8 shrink-0 place-items-center border border-solid border-accent-line bg-panel text-accent">
                <span className="font-mono text-12 font-bold">05</span>
              </span>
              <div className="min-w-0">
                <p className="font-display text-15 font-bold uppercase tracking-display text-txt">
                  {t("optionalEditor.label")}
                </p>
                <p className="mt-1 max-w-[66ch] text-13 leading-[1.5] text-txt-dim">
                  {t("optionalEditor.lead")}
                </p>
              </div>
            </div>

            <section className="border border-solid border-line bg-panel-2 p-4">
              {/* `onFilesChange` is omitted on purpose: this form assembles its
                  files[] at submit, so `env` is derived from the groups there
                  rather than tracked in a second place that could disagree. */}
              <OptionalGroupsEditor
                groups={optionalGroups}
                onChange={setOptionalGroups}
                files={candidatePaths}
                t={t}
              />
            </section>
          </div>
        )}

        {step === "review" && (
          <div className="flex flex-col gap-3">
          {failedNotice}
          {candidatePaths.length === 0 && (
            <Banner tone="warn" title={t("emptyVersionTitle")}>
              {t("emptyVersionLead")}
            </Banner>
          )}
          <dl className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(18.75rem,1fr))]">
            {[
              [t("versionName"), name],
              [t("minecraft"), minecraft],
              [t("loader"), loader ? `${loader} ${loaderVersion}` : t("vanilla")],
              [t("mods"), String(mods.length)],
              [t("overrides"), String(uploads.length)],
              [t("worlds.label"), String(worlds.length)],
              [
                t("optionalEditor.label"),
                String(optionalGroups.reduce((n, g) => n + g.features.length, 0)),
              ],
              [t("notes"), notes || "—"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center gap-3 border border-solid border-line bg-panel px-3 py-2"
              >
                <dt className="font-display text-11 font-bold uppercase tracking-caps text-txt-dim">
                  {label}
                </dt>
                <dd className="ml-auto truncate font-mono text-12 text-txt">{value}</dd>
              </div>
            ))}
            {/* As the players will read it, not the text box again. */}
            <div className="col-span-full border border-solid border-line bg-panel px-3 py-2">
              <dt className="font-display text-11 font-bold uppercase tracking-caps text-txt-dim">
                {t("changelog")}
              </dt>
              <dd className="mt-2 text-14 text-txt">
                {changelog.trim() ? (
                  <Markdown breaks className="max-w-none text-14 leading-6">{changelog}</Markdown>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="col-span-full">
              <AvPill tone="info" icon="check">
                {t("reviewLead")}
              </AvPill>
            </div>
          </dl>
          </div>
        )}

        </div>

        {/* sticky: below 1100px the admin grid scrolls the whole panel, so a
            plain footer ends up under the mod list instead of on screen. */}
        <div className="sticky bottom-0 z-sticky flex shrink-0 items-center gap-2 border-t border-line bg-panel pt-4 pb-1">
          <Button
            variant="ghost"
            icon="back"
            disabled={stepIndex === 0}
            onClick={() => setStep(STEPS[stepIndex - 1])}
          >
            {t("back")}
          </Button>
          <span className="ml-auto flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cancel")}
            </Button>
            {step === "review" ? (
              <Button
                variant="pri"
                icon="check"
                loading={busy}
                disabled={!canSubmit}
                onClick={() => void submit()}
              >
                {mode === "edit" ? t("saveVersion") : t("create")}
              </Button>
            ) : (
              <Button
                variant="pri"
                icon="chevronRight"
                disabled={!canAdvance}
                onClick={() => setStep(STEPS[stepIndex + 1])}
              >
                {t("continue")}
              </Button>
            )}
          </span>
        </div>
      </div>
      )}
    </AvPanel>
  )
}
