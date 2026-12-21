import { GameArt } from "../components/GameArt"
import { useEffect, useMemo, useState } from "react"

import {
  Badge,
  StatusTag,
  Banner,
  Button,
  Empty,
  ErrorState,
  LoadingState,
  Field,
  Icon,
  IconButton,
  Input,
  Menu,
  Modal,
  Progress,
  SearchInput,
  Select,
  toast,
} from "@boffmedia/ui"
import type { MenuItem } from "@boffmedia/ui"

import { useT } from "../i18n"
import { VersionPicker, dependenciesOf } from "../components/VersionPicker"
import type { VersionChoice } from "../components/VersionPicker"
import {
  exportMrpack,
  exportServerMrpack,
  exportServerZip,
  instanceReveal,
  localPackDuplicate,
  localPackSave,
  serverStatus,
  openUrl,
} from "../runtime"
import { usePackJob, isPackJobCancelled } from "../components/pack/usePackJob"
import { DuplicatePackDialog } from "../components/pack/DuplicatePackDialog"
import type { DuplicateOptions } from "../runtime"
import { ImportPackPage } from "../components/pack/ImportPackPage"
import { DeleteLocalPackModal, UninstallPackModal } from "../components/pack/PackDeleteDialogs"
import { RepairPackModal } from "../components/pack/RepairPackModal"
import type { GameType, InstallState, PackEntry, ServerStatus } from "../services/types"
import type { SystemId } from "../services/systems"
import { SYSTEMS, systemOfEntry } from "../services/systems"
import { getModule } from "../services/gameModules"
import { useApp } from "../state/app"
import { formatBytes, formatPlaytime, formatWhen } from "../utils/format"
import { PHASE_LABEL } from "../utils/labels"

/** RF-03/RF-04: pings once on mount, only when the pack declares a server, and
 *  degrades silently to offline — there is no error state to render, so a
 *  ping that throws is caught and folded into the same offline badge a timeout
 *  produces. */
function ServerStatusTag({ server }: { server: { host?: string | null; port?: number | null } }) {
  const t = useT("packs")
  const [status, setStatus] = useState<ServerStatus | null>(null)
  const host = server.host ?? ""
  // A port is optional: a bare host is behind an SRV record, and the native ping
  // resolves the real port itself, so pass undefined (never 25565) to let it.
  const port = server.port ?? undefined

  useEffect(() => {
    if (!host) return
    let cancelled = false
    void serverStatus(host, port)
      .then((s) => {
        if (!cancelled) setStatus(s)
      })
      .catch(() => {
        if (!cancelled) setStatus({ online: false, players: null, motd: null, latencyMs: null })
      })
    return () => {
      cancelled = true
    }
  }, [host, port])

  // A server pack with no usable host (a legacy `{}` row): still a server pack,
  // but there is nothing to ping.
  if (!host) return <StatusTag tone="warn" dot>{t("serverUnavailable")}</StatusTag>
  if (!status) return <StatusTag tone="info" dot>{t("consulting")}</StatusTag>
  if (!status.online) return <StatusTag tone="bad" dot>{t("serverOffline")}</StatusTag>
  return (
    <StatusTag tone="ok" dot>
      {status.players
        ? t("playersOnline", { online: status.players.online, max: status.players.max })
        : t("serverOnline")}
    </StatusTag>
  )
}

function StateBadge({ state, available }: { state: InstallState; available: boolean }) {
  const t = useT("packs")
  switch (state.kind) {
    case "installed":
      return <Badge tone="ok">{t("installedState")}</Badge>
    case "outdated":
      return <Badge tone="warn">{t("outdatedState")}</Badge>
    case "installing":
      return <Badge tone="info">{t("installingState")}</Badge>
    case "broken":
      return <Badge tone="bad">{t("brokenState")}</Badge>
    default:
      return <Badge>{t(available ? "availableState" : "notAvailable")}</Badge>
  }
}

function AccessTag({ entry }: { entry: PackEntry }) {
  const t = useT("packs")
  const kind = entry.pack.accessKind
  if (kind === "public") return <StatusTag icon="globe">{t("publicAccess")}</StatusTag>
  if (kind === "password") return <StatusTag tone="info" icon="lock">{t("passwordAccess")}</StatusTag>
  return <StatusTag tone="accent" icon="check">{t("grantedAccess")}</StatusTag>
}

function LibraryCard({
  entry,
  layout,
  hero = false,
}: {
  entry: PackEntry
  layout?: "card" | "compact" | "row"
  hero?: boolean
}) {
  const ui = useT("desktopShell")
  const t = useT("packs")
  const tp = useT("packDetail")
  const { go, install, play, repair, game, offline, reloadPacks, stop } = useApp()
  const { pack, latest, state } = entry
  const busy = game.kind === "preparing" || game.kind === "running"
  const running = game.kind === "running" && game.packId === pack.id
  // A pack with no published version is listed but cannot be installed —
  // offering the button anyway would produce a 404 the player cannot act on.
  const needsInstall = !!latest && (state.kind === "not-installed" || state.kind === "outdated")
  const isLocal = entry.origin === "local"
  // "Has files on disk", the condition for Open folder / Uninstall — a broken
  // install still has a directory to open and to remove.
  const installed = state.kind === "installed" || state.kind === "outdated" || state.kind === "broken"
  const showMenu = isLocal || installed

  const [deleting, setDeleting] = useState(false)
  const [uninstalling, setUninstalling] = useState(false)
  const [repairing, setRepairing] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const { job, start: startJob } = usePackJob(pack.slug)

  const doDuplicate = async (options: DuplicateOptions) => {
    setDuplicating(false)
    try {
      const copy = await startJob("duplicate", () => localPackDuplicate(pack.slug, options))
      toast.success(tp("duplicateSuccess", { name: copy.pack.name }))
      reloadPacks()
    } catch (err) {
      if (isPackJobCancelled(err)) toast.info(tp("duplicateCancelled"))
      else toast.error((err as { message?: string })?.message ?? tp("duplicateError"))
    }
  }

  const doExport = async (serverOnly: boolean) => {
    try {
      const report = await startJob(serverOnly ? "serverMrpack" : "mrpack", () =>
        (serverOnly ? exportServerMrpack : exportMrpack)(pack.slug),
      )
      toast.success(
        report.skipped.length > 0
          ? tp("exportSkipped", { count: report.skipped.length })
          : tp("exportSuccess"),
      )
    } catch (err) {
      if (isPackJobCancelled(err)) toast.info(tp("exportCancelledToast"))
      else toast.error((err as { message?: string })?.message ?? tp("exportError"))
    }
  }

  const doExportServerZip = async () => {
    try {
      const report = await startJob("serverZip", () => exportServerZip(pack.slug))
      toast.success(
        report.skipped.length > 0
          ? tp("exportServerZipSkipped", { count: report.skipped.length })
          : tp("exportServerZipSuccess"),
      )
    } catch (err) {
      if (isPackJobCancelled(err)) toast.info(tp("exportCancelledToast"))
      else toast.error((err as { message?: string })?.message ?? tp("exportServerZipError"))
    }
  }

  const openFolder: MenuItem = {
    label: t("openInstanceFolder"),
    icon: "folder",
    onSelect: () => void instanceReveal(pack.slug, ""),
  }
  const moreInfoAction: MenuItem = {
    label: t("moreInfo"),
    icon: "external",
    onSelect: () => void openUrl(`/app/packs/${pack.slug}`),
  }
  const menuItems: MenuItem[] = isLocal
    ? [
        { label: tp("editLocalMenu"), icon: "edit", onSelect: () => go("pack", pack.id, { edit: true }) },
        {
          label: job?.job === "duplicate" ? tp("duplicatingMenu") : tp("duplicateLocalMenu"),
          icon: "copy",
          disabled: job !== null,
          onSelect: () => setDuplicating(true),
        },
        { label: job?.job === "mrpack" ? tp("exportingMenu") : tp("exportMenu"), icon: "upload", disabled: job !== null, onSelect: () => void doExport(false) },
        { label: job?.job === "serverMrpack" ? tp("exportingServerMenu") : tp("exportServerMenu"), icon: "upload", disabled: job !== null, onSelect: () => void doExport(true) },
        {
          label: job?.job === "serverZip"
            ? tp("exportingServerZipMenu", { done: job.done, total: job.total })
            : tp("exportServerZipMenu"),
          icon: "server",
          disabled: job !== null,
          onSelect: () => void doExportServerZip(),
        },
        ...(installed ? [openFolder] : []),
        { sep: true },
        {
          label: t("deleteLocalMenu"),
          icon: "trash",
          danger: true,
          disabled: state.kind === "installing" || (busy && game.packId === pack.id),
          onSelect: () => setDeleting(true),
        },
      ]
    : [
        moreInfoAction,
        openFolder,
        { sep: true },
        {
          label: t("uninstallMenu"),
          icon: "trash",
          danger: true,
          disabled: state.kind === "installing" || (busy && game.packId === pack.id),
          onSelect: () => setUninstalling(true),
        },
      ]

  const blocked =
    (state.kind === "installed" || state.kind === "outdated") &&
    (!!state.missingUserFiles?.length || state.randomizerBlocked)
  const actions = running ? (
    <Button variant="danger" icon="stop" onClick={stop}>
      {tp("stop")}
    </Button>
  ) : state.kind === "broken" ? (
    <Button
      size="sm"
      variant="default"
      icon="refresh"
      // Repair re-downloads the broken files, so it needs a network too.
      disabled={!latest || offline}
      title={offline ? t("repairOfflineTitle") : undefined}
      onClick={() => (pack.gameType === "emulator" ? void repair(pack.id) : setRepairing(true))}
    >
      {t("repair")}
    </Button>
  ) : (
    <Button
      size={hero ? "lg" : "sm"}
      className={hero ? "min-w-[156px]" : undefined}
      variant="pri"
      icon={needsInstall ? "download" : "play"}
      loading={state.kind === "installing" || (!needsInstall && game.kind === "preparing")}
      // Offline, installing is impossible — but PLAYING an already installed
      // pack is exactly what offline mode exists for, so only the install half
      // is disabled.
      disabled={
        !latest || state.kind === "installing" || (needsInstall && offline) || (!needsInstall && busy)
      }
      title={needsInstall && offline ? t("installOfflineTitle") : undefined}
      onClick={() => {
        // Launching from the card is the whole point of the library screen;
        // sending the player to the detail view to press a second button is
        // what made every pack look unplayable from here.
        if (blocked) go("pack", pack.id)
        else if (needsInstall) void install(pack.id)
        else void play(pack.id)
      }}
    >
      {blocked
        ? ui("view")
        : !latest
          ? t("notAvailable")
          : state.kind === "outdated"
            ? t("update")
            : needsInstall
              ? t("install")
              : running
                ? t("running")
                : t("play")}
    </Button>
  )

  const detail = () => go("pack", pack.id)
  const menu = showMenu && (
    <Menu
      align="end"
      aria-label={tp("moreActions")}
      items={menuItems}
      trigger={<IconButton name="more" size="sm" aria-label={tp("moreActions")} />}
    />
  )
  const hint = running
    ? ui("playing")
    : state.kind === "outdated"
      ? t("update") + " " + latest?.name
      : state.kind === "installed" && state.pinned
        ? ui("pinned")
        : state.kind === "broken"
          ? state.reason
          : state.kind === "installing"
            ? PHASE_LABEL[state.progress.phase] + " " + Math.round(state.progress.fraction * 100) + "%"
            : entry.lastPlayed
              ? formatWhen(entry.lastPlayed)
              : state.kind === "not-installed"
                ? ui("available")
                : t("neverPlayed")
  if (hero)
    return (
      <div className="relative z-10 flex min-w-0 flex-col items-start justify-center pl-6 wlg:pl-8">
        <span className="max-w-full truncate text-14 font-bold text-accent">{hint}</span>
        <h1 className="h-x hero-name" title={pack.name}>
          {pack.name}
        </h1>
        <p className="mt-1 max-w-full truncate text-14 text-txt-muted">
          {latest?.minecraft && !(state.kind === "installed" && state.pinned)
            ? "Minecraft " + latest.minecraft + " · "
            : ""}
          {state.kind === "installed" && state.pinned ? ui("pinned") : latest?.name}
          {entry.playMs ? " · " + t("playtime", { time: formatPlaytime(entry.playMs) }) : ""}
        </p>
        <div className="mt-5 flex items-center gap-2.5">
          {actions}
          <Button variant="ghost" size="lg" onClick={detail}>
            {ui("view")}
          </Button>
        </div>
        <div className="mt-3 flex max-w-full items-center gap-2 truncate text-13 text-txt-muted empty:hidden">
          {entry.server && (
            <>
              <ServerStatusTag server={entry.server} />
              {entry.server.host}
            </>
          )}
        </div>
      </div>
    )
  return (
    <>
      {layout === "row" ? (
        <article className="library-row border-b border-line">
          <button className="size-12" aria-label={pack.name} onClick={detail}>
            <GameArt entry={entry} icon />
          </button>
          <button className="min-w-0 text-left" title={pack.name} onClick={detail}>
            <b className="pack-name block">{pack.name}</b>
            <span className="block truncate text-13 text-txt-muted">{hint}</span>
          </button>
          <div className="row-access">
            <AccessTag entry={entry} />
          </div>
          <div className="row-status">
            <StateBadge state={state} available={!!latest} />
          </div>
          <span className="row-size cap truncate text-right text-12 text-txt-muted">
            {state.kind === "installed" || state.kind === "outdated" ? formatBytes(state.sizeBytes) : "—"}
          </span>
          <div className="row-action">{actions}</div>
          <div className="flex justify-end">{menu}</div>
        </article>
      ) : (
        <article
          className="group relative min-w-0"
          style={{ contentVisibility: "auto", containIntrinsicSize: "auto 245px" }}
        >
          <button
            className="block w-full text-left"
            onClick={detail}
            title={pack.name}
            onContextMenu={(e) => {
              const trigger = e.currentTarget.nextElementSibling?.querySelector(
                "button:last-child",
              ) as HTMLButtonElement | null
              if (showMenu && trigger) {
                e.preventDefault()
                ;(
                  e.currentTarget.nextElementSibling?.querySelector(
                    "button[aria-label]",
                  ) as HTMLButtonElement | null
                )?.click()
              }
            }}
          >
            <div className="cover-cut relative aspect-[3/4] overflow-hidden bg-panel transition-[filter] group-hover:brightness-110">
              <GameArt entry={entry} cover />
              {state.kind === "installing" && (
                <div className="absolute inset-x-0 bottom-0">
                  <Progress value={state.progress.fraction * 100} />
                </div>
              )}
            </div>
            <strong className="pack-name mt-2 block text-15">{pack.name}</strong>
            <span
              className={
                "block truncate text-13 " +
                (state.kind === "outdated"
                  ? "text-accent"
                  : state.kind === "broken"
                    ? "text-bad"
                    : "text-txt-muted")
              }
            >
              {hint}
            </span>
          </button>
          <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-1 bg-black/80 p-1.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            {actions}
            {menu}
          </div>
        </article>
      )}
      {isLocal && (
        <DeleteLocalPackModal
          open={deleting}
          slug={pack.slug}
          name={pack.name}
          onClose={() => setDeleting(false)}
          onDone={reloadPacks}
        />
      )}
      {!isLocal && (
        <UninstallPackModal
          open={uninstalling}
          slug={pack.slug}
          name={pack.name}
          gameType={pack.gameType}
          blocked={running}
          onClose={() => setUninstalling(false)}
          onDone={reloadPacks}
        />
      )}
      <DuplicatePackDialog
        open={duplicating}
        entry={entry}
        onClose={() => setDuplicating(false)}
        onSubmit={(options) => void doDuplicate(options)}
      />
      <RepairPackModal
        open={repairing}
        name={pack.name}
        onClose={() => setRepairing(false)}
        onConfirm={() => {
          setRepairing(false)
          void repair(pack.id)
        }}
      />
    </>
  )
}

/** RF-05: a minimal creation form — name, Minecraft version and loader. Mods
 *  are added afterwards from the pack's own detail view; this only needs to
 *  produce a valid, empty PackManifest for `local_pack_save` to persist. */
function CreateLocalPackModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
}) {
  const t = useT("packs")
  const [name, setName] = useState("")
  // Empty minecraft on purpose: the picker fills it with Mojang's latest
  // release once the real list arrives.
  const [choice, setChoice] = useState<VersionChoice>({ minecraft: "", loader: "", loaderVersion: "" })
  const [loadingVersions, setLoadingVersions] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async () => {
    if (!name.trim()) {
      setError(t("nameRequired"))
      return
    }
    if (!choice.minecraft) {
      setError(t("versionRequired"))
      return
    }
    if (choice.loader && !choice.loaderVersion) {
      setError(t("loaderVersionRequired"))
      return
    }
    setSaving(true)
    setError(null)
    try {
      await localPackSave({
        formatVersion: 1,
        // No `id` at all rather than "": the schema requires a non-empty
        // string, and Rust only fills in what is absent.
        pack: { name: name.trim(), access: { kind: "public" } },
        version: {
          id: "local-v1",
          name: "local",
          createdAt: new Date().toISOString(),
          dependencies: dependenciesOf(choice),
          files: [],
        },
      })
      setName("")
      onCreated()
      onClose()
    } catch (err) {
      setError((err as { message?: string })?.message ?? t("createLocalError"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t("modalTitle")}>
      <div className="flex flex-col gap-4">
        <Field label={t("nameField")}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("namePlaceholder")} />
        </Field>
        <VersionPicker value={choice} onChange={setChoice} onLoadingChange={setLoadingVersions} />
        {error && <p className="text-xs text-bad">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button size="sm" onClick={onClose}>
            {t("cancelButton")}
          </Button>
          <Button
            size="sm"
            variant="pri"
            loading={saving}
            disabled={loadingVersions}
            onClick={() => void create()}
          >
            {t("createButton")}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/** L2 — the game-system filter, moved out of the app rail and into the screen it
 *  actually belongs to. It is one screen's filter, and it was occupying the only
 *  navigation space the app has.
 *
 *  Hidden below two systems, exactly as the rail's block was: a single chip that
 *  filters nothing is a control that can only mislead. */
const filters = ["all", "installed", "available", "updates", "local"] as const
function matches(entry: PackEntry, filter: string) {
  switch (filter) {
    case "installed":
      return ["installed", "outdated", "broken"].includes(entry.state.kind)
    case "available":
      return entry.state.kind === "not-installed"
    case "updates":
      return entry.state.kind === "outdated"
    case "local":
      return entry.origin === "local"
    default:
      return true
  }
}

export function Packs() {
  const t = useT("packs")
  const ui = useT("desktopShell")
  const common = useT("common")
  const [filter, setFilter] = useState("all")
  const [sort, setSort] = useState(() => {
    try {
      return localStorage.getItem("app:librarySort") || "recent"
    } catch {
      return "recent"
    }
  })
  const [featured, setFeatured] = useState<string>()

  const {
    go,
    packs,
    packsLoading,
    packsError,
    reloadPacks,
    selectedSystem,
    settings,
    patchSettings,
    hasSession,
    boffSignIn,
    backendStatus,
    boffRestoreError,
    selectSystem,
  } = useApp()

  // A session that DIED is not the same as never having had one. With no
  // sign-in wall in front of this screen, this banner is the only place that
  // difference can be explained — otherwise a player who was signed in
  // yesterday is silently signed out today with no account of why.
  const sessionExpired = boffRestoreError?.needsSignin === true
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)

  const sorted = useMemo(
    () =>
      [...packs].sort((a, b) => {
        if (sort === "name") return a.pack.name.localeCompare(b.pack.name)
        if (sort === "size")
          return (
            ("sizeBytes" in b.state ? b.state.sizeBytes : 0) -
            ("sizeBytes" in a.state ? a.state.sizeBytes : 0)
          )
        return (b.lastPlayed ?? "").localeCompare(a.lastPlayed ?? "")
      }),
    [packs, sort],
  )
  const stage = sorted.slice(0, 4)
  const current = stage.find((p) => p.pack.id === featured) ?? stage[0]
  const systems = SYSTEMS.filter((sys) => packs.some((p) => systemOfEntry(p) === sys.id))
  const shown = useMemo(() => {
    let result = sorted.filter(
      (p) => matches(p, filter) && (selectedSystem === "All" || systemOfEntry(p) === selectedSystem),
    )
    // Filter by search query
    const q = query.trim().toLowerCase()
    if (q) {
      result = result.filter(
        (p) =>
          p.pack.name.toLowerCase().includes(q) ||
          (p.pack.summary ?? "").toLowerCase().includes(q) ||
          p.pack.slug.includes(q),
      )
    }

    return result
  }, [sorted, filter, query, selectedSystem])

  // The import page owns the whole screen while it is open: it hosts the mod
  // browser, which is three panes wide and does not fit beside the library.
  if (importing) {
    return (
      <ImportPackPage
        onBack={() => setImporting(false)}
        onImported={() => {
          reloadPacks()
          setImporting(false)
        }}
      />
    )
  }

  const gameType: GameType =
    selectedSystem === "All"
      ? "minecraft"
      : selectedSystem === "nds" || selectedSystem === "gba"
        ? "emulator"
        : selectedSystem
  const module = getModule(gameType)
  const add: MenuItem[] = []
  if (module.canImport)
    add.push({ label: t("importButton"), icon: "upload", onSelect: () => setImporting(true) })
  if (module.canCreate)
    add.push({ label: t("createLocalButton"), icon: "plus", onSelect: () => setCreating(true) })
  return (
    <div className="scroll h-full min-h-0">
      {current && (
        <section className="library-hero relative flex overflow-hidden border-b border-line">
          <LibraryCard key={current.pack.id} entry={current} hero />
          <button
            className="featured-banner"
            onClick={() => go("pack", current.pack.id)}
            aria-label={current.pack.name}
          >
            <GameArt entry={current} />
          </button>
          {stage.length > 1 && (
            <div className="featured-picker">
              {stage.map((entry) => (
                <button
                  key={entry.pack.id}
                  title={entry.pack.name}
                  aria-label={entry.pack.name}
                  aria-pressed={entry === current}
                  onClick={() => setFeatured(entry.pack.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}
      <div className="sticky top-0 z-strip flex h-14 items-center gap-2 border-b border-line bg-base px-6 wlg:px-8">
        <div className="scroll-x -ml-3 flex h-full min-w-0 flex-1 items-stretch text-14">
          {filters.map((f) => (
            <button key={f} className="section-tab" aria-pressed={f === filter} onClick={() => setFilter(f)}>
              {ui(f)}
              <span className="cap text-12 text-txt-dim wsm:hidden">
                {packs.filter((p) => matches(p, f)).length}
              </span>
            </button>
          ))}
        </div>
        <div className="w-[150px] shrink-0 wsm:w-[115px]">
          <SearchInput size="sm" value={query} onChange={setQuery} placeholder={ui("filter")} />
        </div>
        {systems.length > 1 && (
          <div className="w-[130px] shrink-0 wsm:w-[92px]">
            <Select
              size="sm"
              aria-label={t("systemFilterLabel")}
              value={selectedSystem}
              options={[
                { value: "All", label: t("allSystems") },
                ...systems.map((sys) => ({ value: sys.id, label: common(sys.labelKey) })),
              ]}
              onChange={(id) => selectSystem(id as SystemId | "All")}
            />
          </div>
        )}
        <Menu
          align="end"
          aria-label={ui("sort")}
          trigger={<IconButton name="sliders" size="sm" aria-label={ui("sort")} />}
          items={["recent", "name", "size"].map((k) => ({
            label: ui(k),
            icon: sort === k ? "check" : undefined,
            onSelect: () => {
              setSort(k)
              try {
                localStorage.setItem("app:librarySort", k)
              } catch {
                /* optional */
              }
            },
          }))}
        />
        <div className="flex shrink-0 border border-line">
          {(["card", "compact", "row"] as const).map((layout, i) => (
            <button
              key={layout}
              title={t("layout." + layout)}
              aria-label={t("layout." + layout)}
              aria-pressed={settings.packLayout === layout}
              className={
                "grid size-8 place-items-center " +
                (settings.packLayout === layout ? "bg-panel text-accent" : "text-txt-muted")
              }
              onClick={() => patchSettings({ packLayout: layout })}
            >
              <Icon name={i === 0 ? "grid" : i === 1 ? "cube" : "list"} size={15} />
            </button>
          ))}
        </div>
        {!!add.length && <Menu size="sm" align="end" label={ui("add")} icon="plus" items={add} />}
      </div>
      <div className="px-6 py-5 wlg:px-8">
        <CreateLocalPackModal
          open={creating}
          onClose={() => setCreating(false)}
          onCreated={() => {
            reloadPacks()
            toast.success(t("createLocalSuccess"))
          }}
        />

        {/* Signed out is not an error and not an empty library — it is a library
          with one half of it missing, and the missing half has a name. This is
          the ONLY thing sign-in is asked for on this screen: everything below
          it (local packs, install, launch) works without an account. */}
        {!hasSession && (
          <Banner
            tone={sessionExpired ? "warn" : "info"}
            icon="shield"
            title={sessionExpired ? t("sessionExpiredTitle") : t("signedOutTitle")}
            className="mb-5"
            actions={
              <Button size="sm" variant="pri" onClick={() => void boffSignIn()}>
                {sessionExpired ? t("sessionExpiredAction") : t("signedOutAction")}
              </Button>
            }
          >
            {sessionExpired ? t("sessionExpiredMessage") : t("signedOutMessage")}
          </Banner>
        )}

        {/* Four distinct states, deliberately not collapsed into one: a server
          that cannot be reached is not the same as a library that is empty,
          and telling a player to ask for an invite when the API is down is how
          support tickets get filed against the wrong thing. */}
        {packsError && (
          <ErrorState title={t("libraryLoadError")} description={packsError}>
            <Button size="sm" icon="refresh" onClick={reloadPacks}>
              {t("libraryErrorAction")}
            </Button>
          </ErrorState>
        )}

        {!packsError && packsLoading && packs.length === 0 && (
          <LoadingState title={t("loadingPacks")} description={t("loadingPacaksDetail")} />
        )}

        {/* An empty library has three different reasons, and "ask an admin for an
          invite" is the right advice for exactly one of them. Saying it to a
          player who is simply signed out, or to one whose registry is down,
          sends them to support over something that is not their problem. */}
        {!packsError && !packsLoading && packs.length === 0 && (
          <Empty
            icon={backendStatus === "down" || backendStatus === "unreachable" ? "alert" : "cube"}
            title={
              backendStatus === "down" || backendStatus === "unreachable"
                ? t("noPacksServerDown")
                : hasSession
                  ? t("noPacksAvailable")
                  : t("noPacksSignedOut")
            }
            description={
              backendStatus === "down" || backendStatus === "unreachable"
                ? t("noPacksServerDownDetail")
                : hasSession
                  ? t("noPacksDetail")
                  : t("noPacksSignedOutDetail")
            }
          />
        )}

        {packs.length > 0 && shown.length === 0 && (
          <Empty
            icon="search"
            title={t("searchNoResultsTitle")}
            description={t("searchNoResults", { query })}
          />
        )}

        <div
          className={
            settings.packLayout === "row"
              ? "flex flex-col"
              : settings.packLayout === "compact"
                ? "library-grid compact"
                : "library-grid"
          }
        >
          {shown.map((entry) => (
            <LibraryCard key={entry.pack.id} entry={entry} layout={settings.packLayout} />
          ))}
        </div>

        {packs.length > 0 && (
          <p className="mt-6 flex items-center gap-2 text-xs text-txt-dim">
            <Icon name="shield" size={13} />
            {t("accessInfo")}
          </p>
        )}
      </div>
    </div>
  )
}
