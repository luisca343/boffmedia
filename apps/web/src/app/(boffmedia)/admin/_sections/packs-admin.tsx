"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { Button, ConfirmDialog, Empty, Field, Icon, IconButton, type IconName, Input, LoadingState, Menu, type MenuItem, PackListItem, SearchInput, StatusTag, Table, Tabs, CAPTION, CAPTION_11, DISPLAY_VOICE, toast } from "@boffmedia/ui"
import { ADMIN_ENV } from "../_components/ui/av-env"
import { AvSectionHead, AvStateIcon, formatAdminDate } from "../_components/ui/av-kit"
import { cn } from "@/lib/utils"
import { useStepUp } from "../_components/hooks/useStepUp"
import { PackForm } from "../_components/packs/pack-form"
import { PackServerEditor } from "../_components/packs/pack-server-editor"
import { VersionEditor } from "../_components/packs/version-editor"
import {
  type AccessRow,
  type AdminPack,
  type AuditRow,
  type GrantingEvent,
  type LegacyAccessRow,
  type UserSearchHit,
  type InviteRow,
  type PackVersionRow,
  PacksService,
} from "@/services/api/boffmedia/packsService"

type ConfirmAction = "revoke" | "revokeUuid" | null

// Pack authoring lives here, not in the launcher. The desktop
// app only installs and plays; creating packs, cutting versions and granting
// access are admin work and belong on a real screen with a keyboard.
//
// Everything is a pane in the detail column, CurseForge-style: the packs list
// never disappears and every view is a URL, so back and refresh both work.

const ACCESS_ICON: Record<AdminPack["accessKind"], IconName> = {
  public: "globe",
  password: "key",
  allowlist: "lock",
}

/** Row and header actions: quiet icons, grown to a 44px target on a phone. */
const ICON_ACTION = { variant: "ghost", size: "sm", voice: "quiet", className: "max-md:size-11" } as const

/** Detail-column views. Anything other than `detail` is driven by `?view=`. */
type View = "detail" | "new-pack" | "edit-pack" | "new-version" | "clone-version" | "edit-version"

const VERSION_VIEWS: Record<string, "create" | "clone" | "edit"> = {
  "new-version": "create",
  "clone-version": "clone",
  "edit-version": "edit",
}

function VersionsTab({
  pack,
  onChanged,
  onCloneVersion,
  onEditVersion,
  reloadToken,
}: {
  pack: AdminPack
  onChanged: () => void
  onCloneVersion: (versionId: string) => void
  onEditVersion: (versionId: string) => void
  /** Bumped by the version editor so the list reloads after a create or edit. */
  reloadToken: number
}) {
  const t = useTranslations("admin.packs")
  const { requestStepUp, stepUpDialog } = useStepUp()
  const [rows, setRows] = useState<PackVersionRow[] | null>(null)
  const [publishing, setPublishing] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<PackVersionRow | null>(null)

  const load = useCallback(async () => {
    const res = await PacksService.versions(pack.id)
    setRows(res.success ? (res.data ?? []) : [])
  }, [pack.id])

  useEffect(() => {
    void load()
  }, [load, reloadToken])

  const remove = async (versionId: string) => {
    const res = await PacksService.deleteVersion(pack.id, versionId)
    if (!res.success) {
      toast({ tone: "bad", title: t("deleteFailed"), msg: res.userMessage })
      return
    }
    toast({ tone: "ok", title: t("versionDeleted") })
    await load()
    onChanged()
  }

  const publish = async (versionId: string) => {
    // Publishing is the moment this version starts installing itself on other
    // people's machines — the API demands a fresh two-factor confirmation.
    const stepUpToken = await requestStepUp(t(`publishIn.${ADMIN_ENV}`))
    if (!stepUpToken) return
    setPublishing(versionId)
    try {
      const res = await PacksService.publishVersion(pack.id, versionId, stepUpToken)
      if (!res.success) {
        toast({ tone: "bad", title: t("publishFailed"), msg: res.userMessage })
        return
      }
      toast({ tone: "ok", title: t("published") })
      await load()
      onChanged()
    } finally {
      setPublishing(null)
    }
  }

  if (!rows) return <LoadingState size="panel" />

  /** State is the leading glyph; only the two versions that matter say it in words. */
  const versionCell = (v: PackVersionRow) => {
    const latest = pack.latestVersionId === v.id
    return (
      <span className="flex min-w-0 items-center gap-3">
        {!v.published ? (
          <AvStateIcon icon="edit" tone="warn" size={20} label={t("draft")} />
        ) : latest ? (
          <AvStateIcon icon="badgeCheck" tone="ok" size={20} label={t("latest")} />
        ) : (
          <AvStateIcon icon="check" size={20} label={t("publishedPill")} />
        )}
        <span className="min-w-0">
          <span className="block truncate text-14 font-semibold text-txt">{v.name}</span>
          {!v.published ? (
            <span className="block text-13 font-normal text-warn-fg">{t("draftHint")}</span>
          ) : latest ? (
            <span className="block text-13 font-normal text-txt-dim">{t("latestHint")}</span>
          ) : null}
        </span>
      </span>
    )
  }

  // `minecraft`/`loader` are the Minecraft spec block. Printing them for an
  // emulator pack rendered a literal "null · vanilla".
  const gameCell = (v: PackVersionRow) =>
    pack.gameType === "minecraft"
      ? `${v.minecraft} · ${v.loader ? `${v.loader} ${v.loaderVersion ?? ""}` : t("vanilla")}`
      : (v.emulatorKind ?? t(`gameType.${pack.gameType}`))

  const actionsCell = (v: PackVersionRow) => {
    if (v.published) {
      return (
        <span className="flex justify-end">
          <IconButton name="copy" {...ICON_ACTION} aria-label={t("cloneVersion")} onClick={() => onCloneVersion(v.id)} />
        </span>
      )
    }
    const more: MenuItem[] = [
      { label: t("editVersion"), icon: "edit", onSelect: () => onEditVersion(v.id) },
      { label: t("cloneVersion"), icon: "copy", onSelect: () => onCloneVersion(v.id) },
      { sep: true },
      { label: t("deleteDraft"), icon: "trash", danger: true, onSelect: () => setConfirmDelete(v) },
    ]
    return (
      <span className="flex items-center justify-end gap-0.5">
        <span className="flex gap-0.5 max-[1360px]:hidden">
          <IconButton name="edit" {...ICON_ACTION} aria-label={t("editVersion")} onClick={() => onEditVersion(v.id)} />
          <IconButton name="copy" {...ICON_ACTION} aria-label={t("cloneVersion")} onClick={() => onCloneVersion(v.id)} />
          <IconButton name="trash" {...ICON_ACTION} aria-label={t("deleteDraft")} onClick={() => setConfirmDelete(v)} />
        </span>
        <Button size="sm" icon="upload" className="ml-1.5" loading={publishing === v.id} onClick={() => void publish(v.id)}>
          {t("publish")}
        </Button>
        <span className="min-[1361px]:hidden">
          <Menu
            align="end"
            items={more}
            trigger={<IconButton name="more" {...ICON_ACTION} aria-label={t("moreActions")} />}
          />
        </span>
      </span>
    )
  }

  return (
    <>
      {stepUpDialog}
      {rows.length === 0 ? (
        <Empty size="panel" icon="layers" title={t("noVersions")} description={t("noVersionsLead")} />
      ) : (
        <Table
          foldBelow="lg"
          dense
          rowKey={(_, i) => rows[i].id}
          columns={[
            { key: "version", label: t("colVersion"), width: "32%", className: "py-2", fold: "title" },
            { key: "game", label: t("colGame"), className: "whitespace-nowrap", fold: "hide" },
            { key: "files", label: t("colFiles"), numeric: true, fold: "meta" },
            { key: "created", label: t("colCreated"), className: "whitespace-nowrap", fold: "meta" },
            { key: "actions", label: t("colActions"), srOnly: true, align: "right", fold: "value" },
          ]}
          rows={rows.map((v) => ({
            version: versionCell(v),
            game: gameCell(v),
            files: v.fileCount,
            created: formatAdminDate(v.createdAt),
            actions: actionsCell(v),
          }))}
        />
      )}

      <ConfirmDialog
        open={confirmDelete !== null}
        title={t("confirmDeleteVersion")}
        body={confirmDelete ? t("confirmDeleteVersionLead", { name: confirmDelete.name }) : ""}
        tone="bad"
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => (confirmDelete ? remove(confirmDelete.id) : undefined)}
      />
    </>
  )
}

function AccessTab({ pack }: { pack: AdminPack }) {
  const t = useTranslations("admin.packs")
  const [rows, setRows] = useState<AccessRow[] | null>(null)
  const [legacy, setLegacy] = useState<LegacyAccessRow[]>([])
  const [events, setEvents] = useState<GrantingEvent[]>([])
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<UserSearchHit[]>([])
  const [uuid, setUuid] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirmRevoke, setConfirmRevoke] = useState<{
    userId: number
    source: AccessRow["source"]
  } | null>(null)
  const [confirmRevokeUuid, setConfirmRevokeUuid] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await PacksService.access(pack.id)
    setRows(res.success ? (res.data?.grants ?? []) : [])
    setLegacy(res.success ? (res.data?.legacy ?? []) : [])
    setEvents(res.success ? (res.data?.events ?? []) : [])
  }, [pack.id])

  // Debounced so typing a username is not one request per keystroke.
  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) {
      setHits([])
      return
    }
    const timer = setTimeout(async () => {
      const res = await PacksService.searchUsers(term)
      setHits(res.success ? (res.data ?? []) : [])
    }, 250)
    return () => clearTimeout(timer)
  }, [query])

  const grantToUser = async (userId: number) => {
    setBusy(true)
    try {
      const res = await PacksService.grantToUser(pack.id, userId)
      if (!res.success) {
        toast({ tone: "bad", title: t("grantFailed"), msg: res.userMessage })
        return
      }
      setQuery("")
      setHits([])
      await load()
    } finally {
      setBusy(false)
    }
  }

  // Scoped to one source: an admin grant and an invite grant can coexist, and
  // the row the admin clicked is the only one that should disappear.
  const revokeUser = async (userId: number, source: AccessRow["source"]) => {
    const res = await PacksService.revokeFromUser(pack.id, userId, source)
    if (!res.success) {
      toast({ tone: "bad", title: t("revokeFailed"), msg: res.userMessage })
      return
    }
    await load()
  }

  useEffect(() => {
    void load()
  }, [load])

  const uuidValid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)

  const grant = async () => {
    setBusy(true)
    try {
      const res = await PacksService.grant(pack.id, uuid.toLowerCase())
      if (!res.success) {
        toast({ tone: "bad", title: t("grantFailed"), msg: res.userMessage })
        return
      }
      setUuid("")
      await load()
    } finally {
      setBusy(false)
    }
  }

  const revoke = async (target: string) => {
    const res = await PacksService.revoke(pack.id, target)
    if (!res.success) {
      toast({ tone: "bad", title: t("revokeFailed"), msg: res.userMessage })
      return
    }
    await load()
  }

  return (
    <div className="flex flex-col gap-4">
      {pack.accessKind !== "allowlist" && (
        <p className="text-12 text-txt-dim">{t("aclIrrelevant")}</p>
      )}

      {/* The normal path: a pack is an account-level entitlement. */}
      <div>
        <Field label={t("grantUser")} hint={t("grantUserHint")}>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("grantUserPlaceholder")}
          />
        </Field>
        {hits.length > 0 && (
          <div className="mt-2 flex flex-col gap-1 border border-solid border-line bg-panel-2 p-2 cut-tag cut-tag-edge">
            {hits.map((u) => (
              <button
                key={u.id}
                type="button"
                disabled={busy}
                onClick={() => void grantToUser(u.id)}
                className="focus-ring flex items-center gap-3 px-2 py-1.5 text-left hover:bg-panel disabled:opacity-disabled"
              >
                <span className="font-medium text-txt">{u.username}</span>
                <span className="font-mono text-11 text-txt-dim">{u.email}</span>
                <Icon name="plus" size={13} className="ml-auto text-accent" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* The exception: a player who has not registered yet. */}
      <details className="border border-solid border-line bg-panel-2 p-3 cut-tag cut-tag-edge">
        <summary className={cn(CAPTION_11, "focus-ring cursor-pointer text-txt-dim")}>
          {t("preGrantTitle")}
        </summary>
        <p className="mt-2 text-12 text-txt-dim">{t("preGrantHint")}</p>
        <div className="mt-3 flex items-end gap-3">
          <div className="flex-1">
            <Field
              label={t("grantUuid")}
              hint={t("grantUuidHint")}
              error={uuid && !uuidValid ? t("uuidInvalid") : undefined}
            >
              <Input
                value={uuid}
                onChange={(e) => setUuid(e.target.value)}
                placeholder="069a79f4-44e9-4726-a5be-fca90e38aaf5"
              />
            </Field>
          </div>
          <Button icon="plus" disabled={!uuidValid} loading={busy} onClick={() => void grant()}>
            {t("grant")}
          </Button>
        </div>
        {legacy.length > 0 && (
          <div className="mt-3 flex flex-col gap-1">
            {legacy.map((row) => (
              <div
                key={row.uuid}
                className="flex items-center gap-3 border-b border-line py-2 last:border-0"
              >
                <span className="font-mono text-12 text-txt">{row.uuid}</span>
                <span className="ml-auto font-mono text-11 text-txt-dim">
                  {formatAdminDate(row.grantedAt)}
                </span>
                <IconButton
                  name="trash"
                  {...ICON_ACTION}
                  aria-label={t("revoke")}
                  onClick={() => setConfirmRevokeUuid(row.uuid)}
                />
              </div>
            ))}
          </div>
        )}
      </details>

      {/* Event members hold no ACL row: access derives from membership at every
          check, so the grant list alone under-reports who can install this. */}
      {events.length > 0 && (
        <div className="flex flex-col gap-1 border border-solid border-line bg-panel-2 p-3 cut-tag cut-tag-edge">
          <span className={cn(CAPTION, "text-txt-dim")}>
            {t("derivedFromEvents")}
          </span>
          {events.map((e) => (
            <div key={e.eventId} className="flex items-center gap-3">
              <span className="text-14 text-txt">{e.title}</span>
              <span className="font-mono text-11 text-txt-dim">
                {e.status} · {e.visibility}
              </span>
              <span className="ml-auto font-mono text-11 text-txt">
                {t("derivedMembers", { count: e.memberCount })}
              </span>
            </div>
          ))}
        </div>
      )}

      {!rows && <LoadingState size="panel" />}
      {rows && rows.length === 0 && legacy.length === 0 && events.length === 0 && (
        <Empty size="panel" icon="users" title={t("noAccess")} description={t("noAccessLead")} />
      )}
      {rows && rows.length > 0 && (
        <div className="flex flex-col gap-1">
          {rows.map((row) => (
            <div
              key={`${row.userId}-${row.source}`}
              className="flex flex-wrap items-center gap-3 border-b border-line py-2 last:border-0"
            >
              <span className="font-medium text-txt">{row.username}</span>
              <span className="font-mono text-11 text-txt-dim">{row.email}</span>
              <StatusTag icon={row.source === "invite" ? "mail" : "user"}>
                {t(row.source === "invite" ? "sourceInvite" : "sourceAdmin")}
              </StatusTag>
              <span className="ml-auto font-mono text-11 text-txt-dim">
                {formatAdminDate(row.grantedAt)}
              </span>
              <IconButton
                name="trash"
                {...ICON_ACTION}
                aria-label={t("revoke")}
                onClick={() => setConfirmRevoke({ userId: row.userId, source: row.source })}
              />
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmRevoke !== null}
        title={t("confirmRevokeAccess")}
        body={
          confirmRevoke !== null
            ? t("confirmRevokeUserLead", {
                name:
                  rows?.find(
                    (r) => r.userId === confirmRevoke.userId && r.source === confirmRevoke.source,
                  )?.username ?? String(confirmRevoke.userId),
              })
            : ""
        }
        tone="bad"
        onClose={() => setConfirmRevoke(null)}
        onConfirm={() =>
          confirmRevoke !== null
            ? revokeUser(confirmRevoke.userId, confirmRevoke.source)
            : undefined
        }
      />

      <ConfirmDialog
        open={confirmRevokeUuid !== null}
        title={t("confirmRevokeAccess")}
        body={
          confirmRevokeUuid ? t("confirmRevokeAccessLead", { uuid: confirmRevokeUuid }) : ""
        }
        tone="bad"
        onClose={() => setConfirmRevokeUuid(null)}
        onConfirm={() => (confirmRevokeUuid ? revoke(confirmRevokeUuid) : undefined)}
      />
    </div>
  )
}

function InvitesTab({ pack }: { pack: AdminPack }) {
  const t = useTranslations("admin.packs")
  const [rows, setRows] = useState<InviteRow[] | null>(null)
  const [maxUses, setMaxUses] = useState("1")
  const [busy, setBusy] = useState(false)
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await PacksService.invites(pack.id)
    setRows(res.success ? (res.data ?? []) : [])
  }, [pack.id])

  useEffect(() => {
    void load()
  }, [load])

  const create = async () => {
    setBusy(true)
    try {
      const res = await PacksService.createInvite(pack.id, Number(maxUses) || 1)
      if (!res.success) {
        toast({ tone: "bad", title: t("inviteFailed"), msg: res.userMessage })
        return
      }
      toast({ tone: "ok", title: t("inviteCreated"), msg: res.data?.code })
      await load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-3">
        <div className="w-[10rem]">
          <Field label={t("maxUses")}>
            <Input
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
            />
          </Field>
        </div>
        <Button icon="plus" loading={busy} onClick={() => void create()}>
          {t("newInvite")}
        </Button>
      </div>

      {!rows && <LoadingState size="panel" />}
      {rows && rows.length === 0 && <Empty size="panel" icon="mail" title={t("noInvites")} />}
      {rows && rows.length > 0 && (
        <div className="flex flex-col gap-1">
          {rows.map((inv) => (
            <div
              key={inv.code}
              className="flex flex-wrap items-center gap-3 border-b border-line py-2 last:border-0"
            >
              {/* A spent code dims: the ones that still work are what you scan for. */}
              <span
                className={cn(
                  "font-mono text-13 font-semibold",
                  inv.revoked || inv.uses >= inv.maxUses ? "text-txt-dim" : "text-accent-bright",
                )}
              >
                {inv.code}
              </span>
              {inv.revoked ? (
                <StatusTag icon="x">{t("revoked")}</StatusTag>
              ) : inv.uses >= inv.maxUses ? (
                <StatusTag icon="users">{t("exhausted")}</StatusTag>
              ) : (
                <StatusTag icon="check">{t("active")}</StatusTag>
              )}
              <span className="font-mono text-11 text-txt-dim">
                {inv.uses}/{inv.maxUses}
              </span>
              <span className="ml-auto flex items-center gap-2">
                <IconButton
                  name="copy"
                  {...ICON_ACTION}
                  aria-label={t("copy")}
                  onClick={() => void navigator.clipboard?.writeText(inv.code)}
                />
                {!inv.revoked && (
                  <IconButton
                    name="x"
                    {...ICON_ACTION}
                    aria-label={t("revoke")}
                    onClick={() => setConfirmRevoke(inv.code)}
                  />
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmRevoke !== null}
        title={t("confirmRevokeInvite")}
        body={confirmRevoke ? t("confirmRevokeInviteLead", { code: confirmRevoke }) : ""}
        tone="bad"
        onClose={() => setConfirmRevoke(null)}
        onConfirm={async () => {
          if (!confirmRevoke) return
          await PacksService.revokeInvite(confirmRevoke)
          await load()
        }}
      />
    </div>
  )
}

function AuditTab({ pack }: { pack: AdminPack }) {
  const t = useTranslations("admin.packs")
  const [rows, setRows] = useState<AuditRow[] | null>(null)

  useEffect(() => {
    void PacksService.audit(pack.id).then((res) =>
      setRows(res.success ? (res.data ?? []) : []),
    )
  }, [pack.id])

  if (!rows) return <LoadingState size="panel" />
  if (rows.length === 0) return <Empty size="panel" icon="list" title={t("noAudit")} />

  return (
    <div className="flex flex-col gap-1">
      {rows.map((row) => (
        <div key={row.id} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
          <span className="font-mono text-11 text-txt-dim">
            {formatAdminDate(row.at, { time: true })}
          </span>
          <StatusTag>{row.action}</StatusTag>
          {row.uuid && <span className="font-mono text-11 text-txt-muted">{row.uuid}</span>}
        </div>
      ))}
    </div>
  )
}

function PackMedia({ pack, size }: { pack: AdminPack; size: number }) {
  return pack.iconUrl ? (
    <img src={pack.iconUrl} alt="" className="size-full object-cover" />
  ) : (
    <Icon name={pack.gameType === "emulator" ? "handheld" : "cube"} size={size} />
  )
}

export function PacksAdmin() {
  const t = useTranslations("admin.packs")
  const tCrud = useTranslations("admin.crud")
  const format = useFormatter()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [packs, setPacks] = useState<AdminPack[] | null>(null)
  const [versionsToken, setVersionsToken] = useState(0)
  const [tab, setTab] = useState("versions")
  const [query, setQuery] = useState("")
  // Holds the pack it was opened for, so picking another pack closes it.
  const [serverOpenFor, setServerOpenFor] = useState<string | null>(null)

  // The whole section is addressable: ?pack=<slug>&view=<view>&version=<id>.
  const packSlug = searchParams.get("pack")
  const rawView = searchParams.get("view") ?? "detail"
  const view = (
    ["detail", "new-pack", "edit-pack", "new-version", "clone-version", "edit-version"].includes(rawView)
      ? rawView
      : "detail"
  ) as View
  const versionId = searchParams.get("version") ?? undefined

  /** Writes the pack/view/version triple in one push so back undoes one step,
   *  not three. `null` drops the param. */
  const go = useCallback(
    (next: { pack?: string | null; view?: View | null; version?: string | null }) => {
      const params = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(next)) {
        if (value === null || value === undefined || value === "detail") params.delete(key)
        else params.set(key, value)
      }
      router.replace(`?${params.toString()}`, { scroll: false })
    },
    [router, searchParams],
  )

  const load = useCallback(async () => {
    const res = await PacksService.list()
    setPacks(res.success ? (res.data ?? []) : [])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const pack = useMemo(
    () => packs?.find((p) => p.slug === packSlug) ?? null,
    [packs, packSlug],
  )

  const totals = useMemo(() => {
    const list = packs ?? []
    return {
      packs: list.length,
      versions: list.reduce((n, p) => n + p.versionCount, 0),
      grants: list.reduce((n, p) => n + p.aclCount, 0),
    }
  }, [packs])

  const versionMode = VERSION_VIEWS[view]
  // An edit/clone URL without its version id is a dead view — fall back to the
  // pack detail rather than mounting an editor that prefills from nothing.
  const editorMode =
    versionMode && (versionMode === "create" || versionId) ? versionMode : undefined

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return packs ?? []
    return (packs ?? []).filter(
      (p) =>
        p.name.toLowerCase().includes(needle) || p.slug.toLowerCase().includes(needle),
    )
  }, [packs, query])

  const archive = async (target: AdminPack) => {
    // Archive rather than delete: pack_audit keeps its history and a launcher
    // that cached the id can still resolve it.
    const res = await PacksService.update(target.id, { archived: !target.archived })
    if (!res.success) {
      toast({ tone: "bad", title: t("archiveFailed"), msg: res.userMessage })
      return
    }
    await load()
  }

  // Below 1360px there is room for one column: the list, or what you opened.
  const detailOpen = pack !== null || view === "new-pack"
  const serverOpen = pack !== null && serverOpenFor === pack.id
  const newVersion = () => go({ view: "new-version", version: null })

  return (
    // The whole section is a fixed-height app: header, then two columns that
    // scroll independently. Nothing here scrolls the page.
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={cn(
          "shrink-0 border-b border-solid border-line px-7 pt-5 max-md:px-4",
          detailOpen && "max-[1360px]:hidden",
        )}
      >
        <AvSectionHead
          title={t("packs")}
          description={
            packs && (
              <span className="flex flex-wrap gap-x-4 gap-y-1 text-14">
                <span>{t("totalPacks", { count: totals.packs })}</span>
                <span>{t("totalVersions", { count: totals.versions })}</span>
                <span>{t("totalGrants", { count: totals.grants })}</span>
              </span>
            )
          }
        />
      </div>

      <div className="grid min-h-0 flex-1 [grid-template-columns:18.75rem_minmax(0,1fr)] [grid-template-rows:minmax(0,1fr)] max-[1360px]:[grid-template-columns:minmax(0,1fr)]">
        <section
          aria-label={t("packs")}
          className={cn(
            "flex min-h-0 flex-col border-r border-solid border-line max-[1360px]:border-r-0",
            detailOpen && "max-[1360px]:hidden",
          )}
        >
          {/* Outside the scroller: the filter must stay reachable however far
              down a long pack list you are. */}
          <div className="flex shrink-0 items-center gap-1.5 border-b border-solid border-line px-4 py-3.5">
            <SearchInput value={query} onChange={setQuery} placeholder={t("filterPacks")} className="flex-1" />
            <IconButton
              name="plus"
              variant="ghost"
              voice="quiet"
              aria-label={t("newPack")}
              disabled={view === "new-pack"}
              onClick={() => go({ pack: null, view: "new-pack", version: null })}
            />
          </div>
          {!packs && <LoadingState size="panel" />}
          {packs && packs.length === 0 && (
            <Empty size="panel" icon="cube" title={t("noPacks")} description={t("noPacksLead")} />
          )}
          {packs && packs.length > 0 && filtered.length === 0 && (
            <Empty size="panel" icon="search" title={t("noPackMatches")} />
          )}
          <div className="bm-scroll min-h-0 flex-1 overflow-auto">
            {filtered.map((p) => (
              <PackListItem
                key={p.id}
                selected={p.slug === packSlug}
                onClick={() => go({ pack: p.slug, view: null, version: null })}
                media={<PackMedia pack={p} size={18} />}
                name={p.name}
                meta={`${t(`gameType.${p.gameType}`)} · ${
                  p.latestVersionId
                    ? format.relativeTime(new Date(p.updatedAt), new Date())
                    : t("noPublished").toLocaleLowerCase()
                }`}
                trailing={<>
                  {p.archived && <AvStateIcon icon="archive" label={t("archived")} />}
                  {!p.latestVersionId && <AvStateIcon icon="eyeOff" tone="warn" label={t("noPublished")} />}
                  <AvStateIcon icon={ACCESS_ICON[p.accessKind]} label={t(`access.${p.accessKind}`)} />
                </>}
              />
            ))}
          </div>
        </section>

        <section
          aria-label={t("detail")}
          className={cn("flex min-h-0 min-w-0 flex-col", !detailOpen && "max-[1360px]:hidden")}
        >
          {view !== "detail" && (pack || view === "new-pack") ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3 px-7 pb-7 pt-4 max-md:overflow-auto max-md:px-4">
              <div className="shrink-0">
                <Button
                  size="sm"
                  variant="ghost"
                  voice="quiet"
                  icon="back"
                  className="-ml-3.5"
                  onClick={() => go({ view: null, version: null })}
                >
                  {t(pack ? "backToPack" : "backToPacks")}
                </Button>
              </div>
              {/* The editors scroll inside and pin their own footer, so they need a
                  bounded box; a phone gives them a usable minimum instead. */}
              <div className="grid min-h-0 flex-1 [grid-template-columns:minmax(0,1fr)] [grid-template-rows:minmax(0,1fr)] max-md:min-h-[40rem]">
                {view === "new-pack" ? (
                  <PackForm
                    onClose={() => go({ view: null })}
                    onCreated={async (slug) => {
                      await load()
                      go({ pack: slug, view: null })
                    }}
                  />
                ) : view === "edit-pack" && pack ? (
                  <PackForm
                    key={pack.id}
                    pack={pack}
                    onClose={() => go({ view: null })}
                    onSaved={async () => {
                      await load()
                      go({ view: null })
                    }}
                  />
                ) : pack && editorMode ? (
                  <VersionEditor
                    // Mounted per target: the editor prefills once, and reusing an
                    // instance would carry the previous version's mods into the next.
                    key={`${editorMode}:${versionId ?? "new"}`}
                    pack={pack}
                    mode={editorMode}
                    sourceVersionId={versionId}
                    onClose={() => go({ view: null, version: null })}
                    onSaved={() => {
                      setVersionsToken((n) => n + 1)
                      void load()
                      go({ view: null, version: null })
                    }}
                  />
                ) : null}
              </div>
            </div>
          ) : pack ? (
            <>
              <div className="shrink-0 px-7 pb-4 pt-5 max-md:px-4 max-md:pt-3">
                <Button
                  size="sm"
                  variant="ghost"
                  voice="quiet"
                  icon="back"
                  className="-ml-3.5 hidden max-[1360px]:inline-flex"
                  onClick={() => go({ pack: null, view: null, version: null })}
                >
                  {t("packs")}
                </Button>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <span className="grid size-[3.25rem] shrink-0 place-items-center overflow-hidden bg-panel-2 text-txt-muted max-md:hidden">
                    <PackMedia pack={pack} size={26} />
                  </span>
                  <div className="min-w-0 flex-[1_1_12rem]">
                    <h2 className={cn(DISPLAY_VOICE, "truncate text-24 not-italic normal-case md:text-28")}>{pack.name}</h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
                      <span className="font-mono text-13 text-txt-muted">{pack.slug}</span>
                      {pack.gameType !== "minecraft" && (
                        <StatusTag icon="handheld">{t(`gameType.${pack.gameType}`)}</StatusTag>
                      )}
                      <StatusTag icon={ACCESS_ICON[pack.accessKind]}>{t(`access.${pack.accessKind}`)}</StatusTag>
                      {pack.server?.host && <StatusTag icon="server">{t("serverPack")}</StatusTag>}
                      {!pack.latestVersionId && <StatusTag tone="warn" icon="eyeOff">{t("noPublished")}</StatusTag>}
                      {pack.archived && <StatusTag icon="archive">{t("archived")}</StatusTag>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <IconButton
                      name="edit"
                      {...ICON_ACTION}
                      aria-label={t("editPack")}
                      onClick={() => go({ view: "edit-pack", version: null })}
                    />
                    {pack.gameType === "minecraft" && (
                      <IconButton
                        name="server"
                        {...ICON_ACTION}
                        aria-label={t("serverSection")}
                        aria-expanded={serverOpen}
                        className={cn(ICON_ACTION.className, serverOpen && "text-accent")}
                        onClick={() => setServerOpenFor(serverOpen ? null : pack.id)}
                      />
                    )}
                    <Menu
                      align="end"
                      trigger={<IconButton name="more" {...ICON_ACTION} aria-label={t("moreActions")} />}
                      items={[
                        {
                          label: tCrud("viewPage"),
                          icon: "external",
                          onSelect: () => window.open(`/app/packs/${pack.slug}`, "_blank", "noopener,noreferrer"),
                        },
                        {
                          label: pack.archived ? t("unarchive") : t("archive"),
                          icon: pack.archived ? "refresh" : "archive",
                          onSelect: () => void archive(pack),
                        },
                      ]}
                    />
                    <Button variant="pri" icon="plus" className="ml-3 max-md:hidden" onClick={newVersion}>
                      {t("newVersion")}
                    </Button>
                  </div>
                </div>
                {pack.summary && (
                  <p className="mt-3 line-clamp-2 max-w-[74ch] text-14 leading-[1.45] text-txt-muted">{pack.summary}</p>
                )}
                {pack.gameType === "minecraft" && serverOpen && (
                  <div className="mt-4">
                    <PackServerEditor key={pack.id} pack={pack} onSaved={load} />
                  </div>
                )}
              </div>
              <Tabs
                aria-label={pack.name}
                className="shrink-0 px-7 max-md:overflow-x-auto max-md:overflow-y-hidden max-md:px-4 max-md:[scrollbar-width:none]"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: "versions", label: t("tabVersions"), count: pack.versionCount },
                  { value: "access", label: t("tabAccess"), count: pack.aclCount },
                  { value: "invites", label: t("tabInvites") },
                  { value: "audit", label: t("tabAudit") },
                ]}
              />
              <div
                className={cn(
                  "bm-scroll min-h-0 flex-1 overflow-auto px-7 pb-7 max-md:px-4",
                  tab === "versions" ? "pt-1.5" : "pt-5",
                )}
              >
                {tab === "versions" && (
                  <VersionsTab
                    pack={pack}
                    onChanged={load}
                    reloadToken={versionsToken}
                    onCloneVersion={(id) => go({ view: "clone-version", version: id })}
                    onEditVersion={(id) => go({ view: "edit-version", version: id })}
                  />
                )}
                {tab === "access" && <AccessTab pack={pack} />}
                {tab === "invites" && <InvitesTab pack={pack} />}
                {tab === "audit" && <AuditTab pack={pack} />}
              </div>
              {/* On a phone the one main action sits under the thumb. */}
              <div className="shrink-0 border-t border-solid border-line bg-base-2 px-4 py-3 md:hidden">
                <Button variant="pri" icon="plus" className="w-full" onClick={newVersion}>
                  {t("newVersion")}
                </Button>
              </div>
            </>
          ) : (
            <div className="grid min-h-0 flex-1 place-items-center">
              <Empty size="panel" icon="cube" title={t("selectPack")} description={t("selectPackLead")} />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
