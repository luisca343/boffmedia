"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useStops } from "@/app/smartrotom/taxi/_hooks/queries"
import { useCiudadano, useOficiales, useSetOfficerRoles } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Oficial } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { RANK_KEY, townName } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { BackButton, Button, ChipGroup, DetailPane, Dialog, Empty, Facts, Head, LoadError, SegField, Skeleton, Split, Tabs, Tag, TextField, AreaField, SelectField, Why } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { adminOfflineLock, useAdminLockText, useAdminAddApp, useAdminApps, useAdminPlayerApps, useAdminRemoveApp, useAdminTeleport, useAdminUsers, useSendNotification, type SmartRotomUser } from "../admin/adminApi"

type TabId = "roles" | "apps" | "avisar" | "trasladar"
const TABS: TabId[] = ["roles", "apps", "avisar", "trasladar"]
type FilterId = "todos" | "online" | "offline"
const FILTERS: FilterId[] = ["todos", "online", "offline"]
const RANK_ROLES = ["WINGULL2_AGENTE", "WINGULL2_INSPECTOR", "WINGULL2_ALCALDE"] as const
const NOTIF_FROM = ["system", "chatapp", "starbank", "arcade", "misiones", "bidkea", "admin"] as const

/**
 * Administración › Jugadores: every player of the server, one detail with four tabs (`?tab=`) for the
 * person selected (`?id=<uuid>`): their Gobierno rank, their SmartRotom apps, a notice to them and a
 * move to a saved stop. The server decides who may do each of these; there is no admin grant, no
 * notice to everyone and no teleport by coordinates.
 */
export function Jugadores() {
  const t = useTranslations("boletin.admin.jugadores")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const users = useAdminUsers()
  const officers = useOficiales()
  const id = params.get("id")
  const tab: TabId = TABS.find((x) => x === params.get("tab")) ?? "roles"
  const [text, setText] = useState("")
  const [filter, setFilter] = useState<FilterId>("todos")

  const link = (nextId: string | null, nextTab: TabId) => {
    const q = new URLSearchParams()
    if (nextId) q.set("id", nextId)
    if (nextId && nextTab !== "roles") q.set("tab", nextTab)
    const s = q.toString()
    return s ? `${pathname}?${s}` : pathname
  }

  const list = useMemo(() => {
    const term = text.trim().toLowerCase()
    return (users.data ?? [])
      .filter((u) => (filter === "online" ? !!u.world : filter === "offline" ? !u.world : true))
      .filter((u) => !term || u.username.toLowerCase().includes(term) || u.uuid.toLowerCase().includes(term))
      .sort((a, b) => Number(!!b.world) - Number(!!a.world) || a.username.localeCompare(b.username))
  }, [users.data, text, filter])
  const cargoOf = useMemo(() => new Map((officers.data ?? []).map((o) => [o.uuid, o])), [officers.data])
  const online = (users.data ?? []).filter((u) => !!u.world).length
  const selected = (users.data ?? []).find((u) => u.uuid === id) ?? null
  const filtered = text.trim() !== "" || filter !== "todos"

  if (users.isLoading) return <Skeleton />
  if (users.isError) return <LoadError onRetry={() => void users.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  return (
    <Split
      open={Boolean(id)}
      listLabel={t("label")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub", { online, total: (users.data ?? []).length })}</p>
          <input className="inp" style={{ height: 36, marginTop: 12 }} value={text} placeholder={t("searchPlaceholder")} aria-label={t("searchLabel")} onChange={(e) => setText(e.target.value)} />
          <div style={{ marginTop: 8 }}>
            <ChipGroup label={t("chipsLabel")} value={filter} onChange={(next) => setFilter(next as FilterId)} options={FILTERS.map((f) => ({ id: f, label: t(`chips.${f}`) }))} />
          </div>
        </>
      }
      list={
        list.length === 0 ? (
          <Empty
            title={filtered ? t("noMatchTitle") : t("emptyTitle")}
            body={filtered ? t("noMatchBody") : t("emptyBody")}
            action={filtered ? { label: t("clearFilters"), onClick: () => { setText(""); setFilter("todos") } } : undefined}
          />
        ) : (
          <div role="group" aria-label={t("label")}>
            {list.map((u) => (
              <button
                key={u.uuid}
                type="button"
                className="line"
                style={{ width: "100%", gridTemplateColumns: "40px minmax(0, 1fr) auto", textAlign: "left" }}
                aria-current={u.uuid === id ? "true" : undefined}
                onClick={() => router.push(link(u.uuid, tab), { scroll: false })}
              >
                <Head name={u.username} size={40} />
                <span className="ell">
                  <span className="gb-b">{u.username}</span>
                  <br />
                  <span className="mut" style={{ fontSize: 12.5 }}>
                    {cargoOf.get(u.uuid) ? `${t("cargoSet")} · ` : ""}
                    <span className="mono">{u.uuid.slice(0, 8)}</span>
                  </span>
                </span>
                <Tag tone={u.world ? "ok" : "neu"}>{u.world ? t("online") : t("offline")}</Tag>
              </button>
            ))}
          </div>
        )
      }
      detail={
        selected ? (
          <Detail key={selected.uuid} user={selected} officer={cargoOf.get(selected.uuid) ?? null} officersReady={officers.isSuccess} tab={tab} onTab={(next) => router.push(link(selected.uuid, next), { scroll: false })} onBack={() => router.push(link(null, "roles"), { scroll: false })} />
        ) : (
          <main className="det">
            <Empty title={id ? t("goneTitle") : t("noneTitle")} body={id ? t("goneBody") : t("noneBody")} />
          </main>
        )
      }
    />
  )
}

function Detail({
  user,
  officer,
  officersReady,
  tab,
  onTab,
  onBack,
}: {
  user: SmartRotomUser
  officer: Oficial | null
  officersReady: boolean
  tab: TabId
  onTab: (t: TabId) => void
  onBack: () => void
}) {
  const t = useTranslations("boletin.admin.jugadores")
  const tr = useTranslations("boletin.ranks")
  const format = useFormatter()
  const router = useRouter()
  const citizen = useCiudadano(user.uuid)
  const town = citizen.data?.towns?.[0]
  const last = user.lastCharge ? format.dateTime(new Date(user.lastCharge), { dateStyle: "medium", timeStyle: "short" }) : "—"
  return (
    <main className="det">
      <div className="adm-jhead">
        <BackButton onClick={onBack} label={t("back")} />
        <div className="hstack" style={{ gap: 16, alignItems: "center" }}>
          <Head name={user.username} size={64} />
          <div className="gb-grow">
            <h2 className="h2">{user.username}</h2>
            <div className="hstack" style={{ gap: 8, marginTop: 6 }}>
              <Tag tone={user.world ? "ok" : "neu"}>{user.world ? t("online") : t("offline")}</Tag>
              {user.world && (
                <span className="mut" style={{ fontSize: 14 }}>
                  {t("inWorld", { world: user.world })}
                </span>
              )}
              <span className="mono mut ell" style={{ fontSize: 12 }}>
                {t("uuid", { uuid: user.uuid })}
              </span>
            </div>
          </div>
          <Button size="sm" icon="eye" onClick={() => router.push(`${hrefOf("registro")}?id=${encodeURIComponent(user.uuid)}`)}>
            {t("dossier")}
          </Button>
        </div>
        <div style={{ marginTop: 14 }}>
          <Facts
            items={[
              { label: t("facts.town"), value: citizen.isLoading ? "…" : town ? townName(town) : t("noTown") },
              { label: t("facts.cargo"), value: officer?.rank ? tr(RANK_KEY[officer.rank.role] ?? "agente") : t("noCargo") },
              { label: t("facts.energy"), value: user.energy != null ? String(user.energy) : "—" },
              { label: t("facts.last"), value: last },
            ]}
          />
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <Tabs label={t("tabsLabel")} idBase="gb-jug" items={TABS.map((x) => ({ id: x, label: t(`tabs.${x}`) }))} value={tab} onChange={(next) => onTab(next as TabId)} />
      </div>
      <div role="tabpanel" id="gb-jug-panel" aria-labelledby={`gb-jug-${tab}`} className="bd scroll" style={{ paddingTop: 18 }}>
        {tab === "roles" && <RolesTab user={user} officer={officer} ready={officersReady} />}
        {tab === "apps" && <AppsTab user={user} />}
        {tab === "avisar" && <AvisarTab user={user} />}
        {tab === "trasladar" && <TrasladarTab user={user} />}
      </div>
    </main>
  )
}

// ── Roles ────────────────────────────────────────────────────────────────────

/** The Gobierno rank: none, Agente, Inspector or Alcalde. Saves through the existing role routes, grant first, then lift what is no longer held. */
function RolesTab({ user, officer, ready }: { user: SmartRotomUser; officer: Oficial | null; ready: boolean }) {
  const t = useTranslations("boletin.admin.jugadores.roles")
  const to = useTranslations("boletin.despacho.poblacion.oficiales")
  const tr = useTranslations("boletin.ranks")
  const shell = useShell()
  const lockText = useLockText()
  const { me, uuid: ownUuid } = useGobMe()
  const officers = useOficiales()
  const set = useSetOfficerRoles()
  const current = officer?.rank?.role ?? ""
  const [pick, setPick] = useState<string | null>(null)
  const value = pick ?? current
  const dirty = value !== current
  const [error, setError] = useState<string | null>(null)

  const alcaldes = (officers.data ?? []).filter((o) => o.rank?.role === "WINGULL2_ALCALDE").length
  const state = user.uuid === ownUuid ? to("selfRank") : current === "WINGULL2_ALCALDE" && alcaldes <= 1 ? to("lastAlcalde") : null
  const lock = gate(me, "nombrar", { offline: shell.offline, money: true, state })
  const why = lockText(lock)

  const save = async () => {
    setError(null)
    const held = new Set(officer?.roles ?? [])
    const revoke = value === "" ? [...held] : RANK_ROLES.filter((r) => held.has(r) && r !== value)
    try {
      await set.mutateAsync({ uuid: user.uuid, grant: value === "" ? undefined : value, revoke })
      shell.flash(value === "" ? t("flashNone", { name: user.username }) : t("flash", { name: user.username, rank: tr(RANK_KEY[value]) }))
      setPick(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"))
    }
  }

  if (!ready) return <Skeleton />
  return (
    <>
      <div className="sec">
        <div className="kick">{t("kicker")}</div>
        <div style={{ marginTop: 8 }}>
          <SegField
            label={t("rank")}
            value={value}
            onChange={(v) => !lock.off && setPick(v)}
            options={[{ value: "", label: t("none") }, ...RANK_ROLES.map((r) => ({ value: r, label: tr(RANK_KEY[r]) }))]}
            hint={t("hint", { now: current ? tr(RANK_KEY[current]) : t("none") })}
            error={error}
          />
        </div>
      </div>
      <div className="hstack" style={{ flexWrap: "wrap", marginTop: 14 }}>
        <Button tone="pri" disabled={!dirty || lock.off} loading={set.isPending} onClick={() => void save()}>
          {t("save")}
        </Button>
        <Button tone="qui" disabled={!dirty || set.isPending} onClick={() => setPick(null)}>
          {t("discard")}
        </Button>
        {why && <Why>{why}</Why>}
      </div>
    </>
  )
}

// ── Apps ─────────────────────────────────────────────────────────────────────

/** The apps on this person's SmartRotom. Removing an app does not delete its data. */
function AppsTab({ user }: { user: SmartRotomUser }) {
  const t = useTranslations("boletin.admin.jugadores.apps")
  const shell = useShell()
  const lockText = useLockText()
  const all = useAdminApps()
  const mine = useAdminPlayerApps(user.uuid)
  const add = useAdminAddApp()
  const remove = useAdminRemoveApp()
  const lock = adminOfflineLock(shell.offline)
  const why = lockText(lock)

  if (all.isLoading || mine.isLoading) return <Skeleton />
  if (all.isError || mine.isError) return <LoadError onRetry={() => { void all.refetch(); void mine.refetch() }} />
  const have = new Set((mine.data ?? []).map((a) => a.id))
  const apps = (all.data ?? []).filter((a) => Boolean(a.active))
  if (apps.length === 0) return <Empty title={t("emptyTitle")} body={t("emptyBody")} />
  return (
    <>
      <p className="hint" style={{ marginBottom: 6 }}>
        {t("intro", { name: user.username })}
      </p>
      {why && <Why>{why}</Why>}
      {apps.map((a) => {
        const on = have.has(a.id)
        const essential = [a.name, a.url].some(value => value && ["misiones", "pasaporte"].includes(value.trim().toLowerCase()))
        return (
          <div key={a.id} className="line" style={{ gridTemplateColumns: "36px minmax(0, 1fr) auto", padding: "9px 0" }}>
            <span className="mono gb-b" aria-hidden="true" style={{ border: "1.5px solid var(--i)", width: 32, height: 32, display: "grid", placeItems: "center" }}>
              {a.name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <span className="hstack" style={{ gap: 8 }}>
                <span className="gb-b">{a.name}</span>
                <Tag tone={on ? "ok" : "neu"}>{on ? t("assigned") : t("available")}</Tag>
              </span>
            </span>
            <button
              type="button"
              className="sw"
              aria-pressed={on}
              aria-label={a.name}
              disabled={(on && essential) || lock.off || add.isPending || remove.isPending}
              onClick={() => (on ? remove.mutate({ uuid: user.uuid, id: a.id }) : add.mutate({ uuid: user.uuid, id: a.id }))}
            />
          </div>
        )
      })}
    </>
  )
}

// ── Avisar ───────────────────────────────────────────────────────────────────

/** A notice to this one person: from which app it appears to come, a title, a text and an optional link. */
function AvisarTab({ user }: { user: SmartRotomUser }) {
  const t = useTranslations("boletin.admin.jugadores.avisar")
  const shell = useShell()
  const lockText = useAdminLockText()
  const send = useSendNotification()
  const [from, setFrom] = useState<string>("system")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [link, setLink] = useState("")
  const t2 = useTranslations("boletin.admin.jugadores.avisar.preview")
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({})
  const lock = adminOfflineLock(shell.offline)
  const why = lockText(lock)

  const submit = () => {
    const next = { title: title.trim() ? undefined : t("titleRequired"), body: body.trim() ? undefined : t("bodyRequired") }
    setErrors(next)
    if (next.title || next.body) return
    send.mutate(
      { userUuid: user.uuid, type: from, title: title.trim(), body: body.trim(), link: link.trim() || undefined },
      {
        onSuccess: () => {
          setTitle("")
          setBody("")
          setLink("")
        },
      },
    )
  }

  const appName = t(`froms.${from}`)

  return (
    <div className="cols c2" style={{ gap: 28, alignItems: "start" }}>
      <div className="vstack" style={{ gap: 14 }}>
        <SelectField label={t("from")} value={from} onChange={setFrom} options={NOTIF_FROM.map((f) => ({ value: f, label: t(`froms.${f}`) }))} />
        <TextField label={t("titleLabel")} value={title} onChange={setTitle} placeholder={t("titlePlaceholder")} maxLength={120} error={errors.title} />
        <AreaField label={t("body")} value={body} onChange={setBody} placeholder={t("bodyPlaceholder")} error={errors.body} />
        <TextField label={t("link")} value={link} onChange={setLink} placeholder={t("linkPlaceholder")} hint={t("linkHint")} />
      </div>
      <div className="vstack" style={{ gap: 10 }}>
        <span className="lbl">{t2("label", { name: user.username })}</span>
        <div className="adm-notif" role="group" aria-label={t2("label", { name: user.username })}>
          <span className="adm-tile" aria-hidden="true">
            {appName.slice(0, 1).toUpperCase()}
          </span>
          <div className="gb-grow">
            <span className="kick">
              {appName} · {t2("now")}
            </span>
            <div className="gb-b" style={{ marginTop: 3, fontSize: 15 }}>
              {title.trim() || <span className="mut">{t("titlePlaceholder")}</span>}
            </div>
            <div className="hint" style={{ marginTop: 2, color: "var(--i)" }}>
              {body.trim() || t("bodyPlaceholder")}
            </div>
          </div>
        </div>
        <div className="hstack" style={{ flexWrap: "wrap", marginTop: 6 }}>
          <Button tone="pri" icon="bell" disabled={lock.off} loading={send.isPending} onClick={submit}>
            {t("send", { name: user.username })}
          </Button>
          {why && <Why>{why}</Why>}
        </div>
      </div>
    </div>
  )
}

// ── Trasladar ────────────────────────────────────────────────────────────────

/** Moves the person to a saved stop (never free coordinates). Only while they are online, and it asks first. */
function TrasladarTab({ user }: { user: SmartRotomUser }) {
  const t = useTranslations("boletin.admin.jugadores.trasladar")
  const shell = useShell()
  const lockText = useAdminLockText()
  const { me } = useGobMe()
  const stops = useStops()
  const [stop, setStop] = useState("")
  const [reason, setReason] = useState("")
  const [stopError, setStopError] = useState<string | null>(null)
  const options = useMemo(() => (stops.data ?? []).map((s) => ({ value: s.id, label: s.id })).sort((a, b) => a.label.localeCompare(b.label)), [stops.data])
  const lock = citizenLock(me, { offline: shell.offline, money: true, state: user.world ? null : t("offlineWhy", { name: user.username }) })
  const why = lockText(lock)

  const ask = () => {
    if (!stop) {
      setStopError(t("stopRequired"))
      return
    }
    setStopError(null)
    shell.openDialog((close) => <ConfirmMove user={user} stop={stop} reason={reason.trim()} onDone={() => setReason("")} onClose={close} />)
  }

  if (stops.isLoading) return <Skeleton />
  if (stops.isError) return <LoadError onRetry={() => void stops.refetch()} />
  return (
    <div className="vstack" style={{ gap: 14, maxWidth: 560 }}>
      <p className="hint">{t("intro")}</p>
      <SelectField label={t("stop")} value={stop} onChange={setStop} options={[{ value: "", label: t("pickStop") }, ...options]} error={stopError} />
      <TextField label={t("reason")} value={reason} onChange={setReason} placeholder={t("reasonPlaceholder")} />
      <div className="hstack" style={{ flexWrap: "wrap" }}>
        <Button tone="pri" icon="move" disabled={lock.off} onClick={ask}>
          {t("go", { name: user.username })}
        </Button>
        {why && <Why>{why}</Why>}
      </div>
    </div>
  )
}

function ConfirmMove({ user, stop, reason, onDone, onClose }: { user: SmartRotomUser; stop: string; reason: string; onDone: () => void; onClose: () => void }) {
  const t = useTranslations("boletin.admin.jugadores.trasladar.confirm")
  const move = useAdminTeleport()
  return (
    <Dialog
      kicker={t("kicker", { name: user.username })}
      title={t("title", { stop })}
      intro={t("intro")}
      okLabel={t("ok")}
      busy={move.isPending}
      onOk={() => move.mutate({ uuid: user.uuid, stopId: stop, reason: reason || undefined }, { onSuccess: () => { onDone(); onClose() } })}
      onClose={onClose}
    >
      {null}
    </Dialog>
  )
}
