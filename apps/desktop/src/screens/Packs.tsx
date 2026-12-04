import { useEffect, useMemo, useState } from "react"

import {
  Badge,
  Banner,
  Button,
  CatalogIcon,
  Empty, ErrorState,
  LoadingState,
  Field,
  Icon,
  Input,
  Menu,
  Modal,
  PackCard,
  Progress,
  SearchInput,
  Seg,
  toast,
  ToolHeader,
} from "@boffmedia/ui"
import type { MenuItem } from "@boffmedia/ui"

import { useT } from "../i18n"
import { VersionPicker, dependenciesOf } from "../components/VersionPicker"
import type { VersionChoice } from "../components/VersionPicker"
import {
  exportMrpack,
  exportServerMrpack,
  exportServerZip,
  onServerZipProgress,
  instanceReveal,
  localPackDuplicate,
  localPackSave,
  serverStatus,
  openUrl,
} from "../runtime"
import { ImportPackPage } from "../components/pack/ImportPackPage"
import { DeleteLocalPackModal, UninstallPackModal } from "../components/pack/PackDeleteDialogs"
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
function ServerStatusBadge({ server }: { server: { host?: string | null; port?: number | null } }) {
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
  if (!host) return <Badge tone="warn">{t("serverUnavailable")}</Badge>
  if (!status) return <Badge tone="info">{t("consulting")}</Badge>
  if (!status.online) return <Badge tone="bad">{t("serverOffline")}</Badge>
  return (
    <Badge tone="ok">
      {status.players ? t("playersOnline", { online: status.players.online, max: status.players.max }) : t("serverOnline")}
    </Badge>
  )
}

function StateBadge({ state }: { state: InstallState }) {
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
      return <Badge>{t("notAvailable")}</Badge>
  }
}

function AccessBadge({ entry }: { entry: PackEntry }) {
  const t = useT("packs")
  const kind = entry.pack.accessKind
  if (kind === "public") return <Badge>{t("publicAccess")}</Badge>
  if (kind === "password") return <Badge tone="info">{t("passwordAccess")}</Badge>
  return <Badge tone="live">{t("grantedAccess")}</Badge>
}

/** A library card. The visual chassis (header, server/client banner, footer,
 *  geometry) lives in the shared `@boffmedia/ui` PackCard; this wires the
 *  launcher-specific pieces into its slots — the live server-status ping, the
 *  state-driven action button, and the kebab of per-pack actions — and owns the
 *  destructive-action modals.
 *
 *  Menu vocabulary is split across two namespaces on purpose: the edit /
 *  duplicate / export labels and their result toasts already exist under
 *  `packDetail` (the detail screen offers the same actions), so the card reuses
 *  them via `tp` rather than cloning the strings; only the library-only actions
 *  (delete, uninstall, open folder) are new `packs` keys. */
function LibraryCard({ entry, layout }: { entry: PackEntry; layout?: "card" | "compact" | "row" }) {
  const t = useT("packs")
  const tp = useT("packDetail")
  const { go, install, play, repair, game, offline, reloadPacks } = useApp()
  const { pack, latest, state } = entry
  const busy = game.kind === "preparing" || game.kind === "running"
  const running = game.kind === "running"
  // A pack with no published version is listed but cannot be installed —
  // offering the button anyway would produce a 404 the player cannot act on.
  const needsInstall =
    !!latest && (state.kind === "not-installed" || state.kind === "outdated")
  const isLocal = entry.origin === "local"
  // "Has files on disk", the condition for Open folder / Uninstall — a broken
  // install still has a directory to open and to remove.
  const installed =
    state.kind === "installed" || state.kind === "outdated" || state.kind === "broken"
  const showMenu = isLocal || installed

  const [deleting, setDeleting] = useState(false)
  const [uninstalling, setUninstalling] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  // null = not running. Ships the mod jars themselves, so it is a minutes-long
  // job and a spinner would read as a hang.
  const [serverZip, setServerZip] = useState<{ done: number; total: number } | null>(null)

  const doDuplicate = async () => {
    setDuplicating(true)
    try {
      const copy = await localPackDuplicate(pack.slug, "")
      toast.success(tp("duplicateSuccess", { name: copy.pack.name }))
      reloadPacks()
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? tp("duplicateError"))
    } finally {
      setDuplicating(false)
    }
  }

  const doExport = async (serverOnly: boolean) => {
    try {
      await (serverOnly ? exportServerMrpack : exportMrpack)(pack.slug)
      toast.success(tp("exportSuccess"))
    } catch (err) {
      const message = (err as { message?: string })?.message
      if (message !== tp("exportCancelled")) toast.error(message ?? tp("exportError"))
    }
  }

  const doExportServerZip = async () => {
    setServerZip({ done: 0, total: 0 })
    const stop = onServerZipProgress((e) => {
      if (e.slug === pack.slug) setServerZip({ done: e.done, total: e.total })
    })
    try {
      const report = await exportServerZip(pack.slug)
      toast.success(
        report.skipped.length > 0
          ? tp("exportServerZipSkipped", { count: report.skipped.length })
          : tp("exportServerZipSuccess"),
      )
    } catch (err) {
      const message = (err as { message?: string })?.message
      if (message !== tp("exportCancelled")) toast.error(message ?? tp("exportServerZipError"))
    } finally {
      stop()
      setServerZip(null)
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
          label: duplicating ? tp("duplicatingMenu") : tp("duplicateLocalMenu"),
          icon: "copy",
          onSelect: () => void doDuplicate(),
        },
        { label: tp("exportMenu"), icon: "upload", onSelect: () => void doExport(false) },
        { label: tp("exportServerMenu"), icon: "upload", onSelect: () => void doExport(true) },
        {
          label: serverZip
            ? tp("exportingServerZipMenu", { done: serverZip.done, total: serverZip.total })
            : tp("exportServerZipMenu"),
          icon: "server",
          disabled: serverZip !== null,
          onSelect: () => void doExportServerZip(),
        },
        ...(installed ? [openFolder] : []),
        { sep: true },
        {
          label: t("deleteLocalMenu"),
          icon: "trash",
          danger: true,
          disabled: state.kind === "installing",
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
          disabled: state.kind === "installing",
          onSelect: () => setUninstalling(true),
        },
      ]

  const actions =
    state.kind === "broken" ? (
      <Button
        size="sm"
        variant="default"
        icon="refresh"
        // Repair re-downloads the broken files, so it needs a network too.
        disabled={!latest || offline}
        title={offline ? t("repairOfflineTitle") : undefined}
        onClick={() => void repair(pack.id)}
      >
        {t("repair")}
      </Button>
    ) : (
      <Button
        size="sm"
        variant={needsInstall ? "default" : "pri"}
        icon={needsInstall ? "download" : "play"}
        loading={state.kind === "installing" || (!needsInstall && game.kind === "preparing")}
        // Offline, installing is impossible — but PLAYING an already installed
        // pack is exactly what offline mode exists for, so only the install half
        // is disabled.
        disabled={!latest || (needsInstall && offline) || (!needsInstall && busy)}
        title={needsInstall && offline ? t("installOfflineTitle") : undefined}
        onClick={() => {
          // Launching from the card is the whole point of the library screen;
          // sending the player to the detail view to press a second button is
          // what made every pack look unplayable from here.
          if (needsInstall) void install(pack.id)
          else void play(pack.id)
        }}
      >
        {!latest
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

  // Fallback chain for art: iconUrl → module default → undefined (striped placeholder)
  const module = getModule(pack.gameType)
  const artUrl = pack.iconUrl
    ? pack.iconUrl
    : module.defaultArtUrl
      ? module.defaultArtUrl
      : undefined
  const art = pack.iconUrl ? (
    <CatalogIcon src={pack.iconUrl} size={72} />
  ) : artUrl ? (
    <img src={artUrl} alt="" className="size-full object-cover" />
  ) : undefined

  return (
    <>
      <PackCard
        art={art}
        layout={layout}
        title={pack.name}
        slug={pack.slug}
        stateBadge={<StateBadge state={state} />}
        type={entry.server ? "server" : "client"}
        // RF-02: the banner (and this status) render only when the pack declares
        // a server — including a legacy hostless one, which shows "unavailable".
        serverStatus={entry.server ? <ServerStatusBadge server={entry.server} /> : undefined}
        summary={pack.summary}
        progress={
          state.kind === "installing" ? (
            <>
              <Progress value={state.progress.fraction * 100} />
              <p className="mt-1.5 truncate font-mono text-11 text-txt-dim">
                {PHASE_LABEL[state.progress.phase]}
                {state.progress.currentFile ? ` · ${state.progress.currentFile}` : ""}
              </p>
            </>
          ) : undefined
        }
        error={state.kind === "broken" ? state.reason : undefined}
        badges={
          <>
            <AccessBadge entry={entry} />
            <span className="font-mono text-11 text-txt-dim">
              {latest
                ? // A non-Minecraft pack (emulator, Stardew…) has no `minecraft`
                  // version; its own version name is the one that means something.
                  `${latest.minecraft ?? latest.name} · ${t("filesCount", { count: latest.fileCount })}`
                : t("noPublishedVersion")}
            </span>
            {/* Only when there is something to choose. A "0 opciones" chip on
                every card of a 40-pack library is noise; this one appears only
                where it changes what the player would do next. */}
            {!!latest?.optionalFeatureCount && (
              <Badge tone="info">
                {t("optionalCount", { count: latest.optionalFeatureCount })}
              </Badge>
            )}
          </>
        }
        footerMeta={
          <>
            {entry.lastPlayed ? t("lastPlayed", { when: formatWhen(entry.lastPlayed) }) : t("neverPlayed")}
            {entry.playMs ? ` · ${t("playtime", { time: formatPlaytime(entry.playMs) })}` : ""}
            {state.kind === "installed" || state.kind === "outdated"
              ? ` · ${formatBytes(state.sizeBytes)}`
              : ""}
          </>
        }
        actions={actions}
        menu={
          showMenu ? (
            <Menu
              align="end"
              ariaLabel={tp("moreActions")}
              items={menuItems}
              trigger={
                <span className="inline-flex h-8 w-8 items-center justify-center border border-solid border-line text-txt-muted transition-colors hover:border-accent-line hover:text-accent-bright">
                  <Icon name="more" size={16} />
                </span>
              }
            />
          ) : undefined
        }
        onOpen={() => go("pack", pack.id)}
      />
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
          blocked={running}
          onClose={() => setUninstalling(false)}
          onDone={reloadPacks}
        />
      )}
    </>
  )
}

/** RF-05: a minimal creation form — name, Minecraft version and loader. Mods
 *  are added afterwards from the pack's own detail view; this only needs to
 *  produce a valid, empty PackManifest for `local_pack_save` to persist. */
function CreateLocalPackModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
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
function SystemChips() {
  const t = useT("common")
  const tp = useT("packs")
  const { packs, selectedSystem, selectSystem } = useApp()

  const systems = useMemo(() => {
    const seen = new Set<SystemId>()
    for (const p of packs) seen.add(systemOfEntry(p))
    return Array.from(seen).sort()
  }, [packs])

  if (systems.length < 2) return null

  const meta = new Map(SYSTEMS.map((s) => [s.id, s]))
  const chip = (active: boolean) =>
    `flex items-center gap-1.5 rounded-full border border-solid px-3 py-1 text-xs transition-colors ${
      active
        ? "border-accent bg-accent text-white"
        : "border-line text-txt-muted hover:border-accent-line hover:text-txt"
    }`

  return (
    // Its own line above the toolbar, never inside it: the toolbar already
    // carries search, the layout switch, Import and Create, and folding a
    // variable-length chip row in there is what makes it wrap unpredictably.
    <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label={tp("systemFilterLabel")}>
      <button
        type="button"
        onClick={() => selectSystem("All")}
        aria-pressed={selectedSystem === "All"}
        className={chip(selectedSystem === "All")}
      >
        <Icon name="grid" size={13} />
        {tp("allSystems")}
      </button>
      {systems.map((id) => {
        const system = meta.get(id)
        if (!system) return null
        return (
          <button
            key={id}
            type="button"
            onClick={() => selectSystem(id)}
            aria-pressed={selectedSystem === id}
            className={chip(selectedSystem === id)}
          >
            <Icon name={system.icon} size={13} />
            {t(system.labelKey)}
          </button>
        )
      })}
    </div>
  )
}

export function Packs() {
  const t = useT("packs")
  const tSettings = useT("settings")
  const {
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
    updateQueue,
    queueUpdates,
    stopUpdateQueue,
    offline,
  } = useApp()

  // A session that DIED is not the same as never having had one. With no
  // sign-in wall in front of this screen, this banner is the only place that
  // difference can be explained — otherwise a player who was signed in
  // yesterday is silently signed out today with no account of why.
  const sessionExpired = boffRestoreError?.needsSignin === true
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)

  // Find all outdated packs that can be updated
  const outdatedPacks = useMemo(() => {
    return packs.filter(
      (p) => p.state.kind === "outdated" && p.latest && p.origin === "managed",
    )
  }, [packs])

  const shown = useMemo(() => {
    let result = packs

    // Filter by selected system
    if (selectedSystem !== "All") {
      result = result.filter((p) => systemOfEntry(p) === selectedSystem)
    }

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
  }, [packs, query, selectedSystem])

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

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-8 py-7">
        <ToolHeader
          className="mb-6"
          title={t("title")}
          actions={
        <>
          <div className="w-[17.5rem]">
            <SearchInput value={query} onChange={setQuery} placeholder={t("search")} size="sm" />
          </div>
          <Seg
            value={settings.packLayout}
            onChange={(layout) => patchSettings({ packLayout: layout as typeof settings.packLayout })}
            options={[
              { value: "card", label: t("layout.card") },
              { value: "compact", label: t("layout.compact") },
              { value: "row", label: t("layout.row") },
            ]}
          />
          {(() => {
            // Determine the gameType for the selected system to check module capabilities
            const gameType =
              selectedSystem === "All" ? "minecraft" :
              selectedSystem === "minecraft" ? "minecraft" :
              selectedSystem === "emulator" || selectedSystem === "gba" || selectedSystem === "nds" ? "emulator" :
              selectedSystem as GameType
            const module = getModule(gameType)
            return (
              <>
                {outdatedPacks.length > 0 && (
                  <Button
                    size="sm"
                    icon="download"
                    variant={updateQueue.current ? "default" : "pri"}
                    loading={!!updateQueue.current}
                    disabled={offline}
                    title={offline ? t("installOfflineTitle") : undefined}
                    onClick={() => void queueUpdates(outdatedPacks.map((p) => p.pack.id))}
                  >
                    {updateQueue.current
                      ? t("updateAllUpdating", {
                          count: updateQueue.current ? 1 : 0,
                          total: (updateQueue.queued.length || 0) + (updateQueue.current ? 1 : 0),
                        })
                      : updateQueue.queued.length > 0
                        ? t("updateAllQueued", { count: updateQueue.queued.length })
                        : t("updateAll")}
                  </Button>
                )}
                {module.canImport && (
                  <Button size="sm" icon="upload" onClick={() => setImporting(true)}>
                    {t("importButton")}
                  </Button>
                )}
                {module.canCreate && (
                  <Button size="sm" variant="pri" icon="plus" onClick={() => setCreating(true)}>
                    {t("createLocalButton")}
                  </Button>
                )}
              </>
            )
          })()}
        </>
          }
        />

      <SystemChips />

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
        <ErrorState title={t("libraryLoadError")} lead={packsError}>
          <Button size="sm" icon="refresh" onClick={reloadPacks}>
            {t("libraryErrorAction")}
          </Button>
        </ErrorState>
      )}

      {!packsError && packsLoading && packs.length === 0 && (
        <LoadingState title={t("loadingPacks")} lead={t("loadingPacaksDetail")} />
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
          lead={
            backendStatus === "down" || backendStatus === "unreachable"
              ? t("noPacksServerDownDetail")
              : hasSession
                ? t("noPacksDetail")
                : t("noPacksSignedOutDetail")
          }
        />
      )}

      {packs.length > 0 && shown.length === 0 && (
        <Empty icon="search" title={t("searchNoResultsTitle")} lead={t("searchNoResults", { query })} />
      )}

      <div
        className={
          settings.packLayout === "row"
            ? "flex flex-col gap-2"
            : settings.packLayout === "compact"
              ? "grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(17.5rem,1fr))]"
              : "grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(18.75rem,1fr))]"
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
  )
}
