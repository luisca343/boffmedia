"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useAuditoria, useAuditoriaCounts, useOficiales } from "../../_hooks/queries"
import type { AuditEntry } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { isReserved, nameOf } from "../../_utils/personRef"
import { Button, Chip, Dot, Empty, LoadError, LoadMore, Skeleton, Tabs, Tag } from "../boletin"
import { useShell } from "../shell/ShellContext"
import { useAuditVerb } from "./auditVerb"
import { DEP_INK } from "./CaseDetail"

type TabId = "registro" | "vivo"
const TABS: TabId[] = ["registro", "vivo"]
/** The civic departments the Registro filters by: the app's own slice of the log (`source: gobierno`). */
const DEPS = ["urbanismo", "seguridad", "hacienda", "justicia", "poblacion", "gobierno"] as const
const NEUTRAL_INK = "var(--m)"
const PAGE = 30
const LIVE_PAGE = 100
const POLL_MS = 5000
/** Where a row came from: the app (`gobierno`) or the game (`actividad`). A row of any other source shows only under «Todo». */
const SOURCE_OF = { app: "gobierno", juego: "actividad" } as const
type SourceId = "todo" | "app" | "juego"
const SOURCES: SourceId[] = ["todo", "app", "juego"]
/** A case code inside a ledger target (DEN-4F2A9C, M-0207, B-12...). */
const CODE = /\b[A-Z]{1,4}-[0-9A-Z]{3,8}\b/

const inkOf = (dep: string) => (DEP_INK as Record<string, string>)[dep] ?? NEUTRAL_INK
const matches = (e: AuditEntry, q: string) => `${e.action} ${e.target} ${e.actor?.username ?? ""}`.toLowerCase().includes(q.toLowerCase())

/** Saves lines as a plain-text file. */
function saveTxt(lines: string[], name: string) {
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** The actor as the screen prints it, for the .txt export: «Sistema» when there is none, «Reservado» for the masked person. */
const actorText = (actor: AuditEntry["actor"], system: string, reserved: string) => (!actor ? system : nameOf(actor, reserved))

/** The officer on a row: a link to their dossier, «Reservado» for the masked person, «Sistema» when there is none. */
function Who({ actor }: { actor: AuditEntry["actor"] }) {
  const t = useTranslations("boletin.despacho.auditoria")
  const router = useRouter()
  if (!actor) return <span className="mut">{t("system")}</span>
  if (isReserved(actor)) return <span className="gb-b">{t("reserved")}</span>
  return (
    <button type="button" className="plink gb-b" onClick={() => router.push(`${hrefOf("despacho/poblacion")}?id=${encodeURIComponent(actor.uuid)}`)}>
      {actor.username}
    </button>
  )
}

/**
 * Despacho › Auditoría, read-only for every rank: nothing here edits or deletes a row. Registro is the
 * ledger of what officers did (filter by department, officer and text, export, load more); En vivo is
 * the server feed, fetched every 5 s only while its tab is open, the window is visible and it is not
 * paused. `?tab=` holds the tab.
 */
export function Auditoria() {
  const t = useTranslations("boletin.despacho.auditoria")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const tab: TabId = TABS.find((id) => id === params.get("tab")) ?? "registro"
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="top">
        <div className="gb-grow">
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
        </div>
      </header>
      <Tabs
        label={t("tabsLabel")}
        idBase="gb-auditoria"
        items={TABS.map((x) => ({ id: x, label: t(`tabs.${x}`) }))}
        value={tab}
        onChange={(next) => router.push(next === "registro" ? pathname : `${pathname}?tab=${next}`, { scroll: false })}
      />
      <div role="tabpanel" id="gb-auditoria-panel" aria-labelledby={`gb-auditoria-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {tab === "registro" ? <RegistroTab /> : <VivoTab />}
      </div>
    </div>
  )
}

function RegistroTab() {
  const t = useTranslations("boletin.despacho.auditoria.registro")
  const td = useTranslations("boletin.despacho.auditoria.deps")
  const depLabel = (dep: string) => ((DEPS as readonly string[]).includes(dep) ? td(dep) : dep)
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const tTop = useTranslations("boletin.despacho.auditoria")
  const verb = useAuditVerb()
  const [dep, setDep] = useState<string>("todas")
  const [who, setWho] = useState("")
  const [text, setText] = useState("")
  const [pages, setPages] = useState(1)
  const officers = useOficiales()
  const log = useAuditoria({ source: "gobierno", dep: dep === "todas" ? undefined : dep, actorUuid: who || undefined, pageSize: PAGE * pages }, { keepPrevious: true })
  const counts = useAuditoriaCounts(["", ...DEPS], { source: "gobierno", actorUuid: who || undefined })
  const items = log.data?.items ?? []
  const total = log.data?.total ?? 0
  const q = text.trim()
  const rows = useMemo(() => (q ? items.filter((e) => matches(e, q)) : items), [items, q])
  const filtered = dep !== "todas" || who !== "" || q !== ""
  const when = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  const reset = () => {
    setDep("todas")
    setWho("")
    setText("")
    setPages(1)
  }

  const exportTxt = () => {
    saveTxt(
      rows.map((e) => `${when(e.createdAt)} · ${actorText(e.actor, t("system"), tTop("reserved"))} · ${depLabel(e.dep)} · ${e.action} · ${e.target}`),
      `auditoria-${new Date().toISOString().slice(0, 10)}.txt`,
    )
    shell.flash(t("exported", { count: rows.length }))
  }

  return (
    <div className="page scroll" style={{ paddingTop: 0 }}>
      <div className="in">
        <div className="chips" role="group" aria-label={t("depsLabel")}>
          {["todas", ...DEPS].map((id) => {
            const n = counts.get(id === "todas" ? "" : id)
            return (
              <Chip
                key={id}
                pressed={dep === id}
                count={n}
                onClick={() => {
                  setDep(id)
                  setPages(1)
                }}
              >
                {id !== "todas" && <i style={{ width: 9, height: 9, background: inkOf(id), display: "inline-block", marginRight: 6 }} aria-hidden="true" />}
                {id === "todas" ? t("allDeps") : td(id)}
              </Chip>
            )
          })}
        </div>
        <div className="hstack" style={{ flexWrap: "wrap", margin: "14px 0 0" }}>
          <input className="inp" style={{ height: 38, maxWidth: 320 }} value={text} placeholder={t("searchPlaceholder")} aria-label={t("searchLabel")} onChange={(e) => setText(e.target.value)} />
          <select
            className="sel"
            style={{ height: 38, maxWidth: 240 }}
            value={who}
            aria-label={t("officerLabel")}
            onChange={(e) => {
              setWho(e.target.value)
              setPages(1)
            }}
          >
            <option value="">{t("allOfficers")}</option>
            {(officers.data ?? []).map((o) => (
              <option key={o.uuid} value={o.uuid}>
                {o.username}
              </option>
            ))}
          </select>
          {filtered && (
            <Button tone="qui" size="sm" onClick={reset}>
              {t("clear")}
            </Button>
          )}
          <span className="gb-grow" />
          <Button size="sm" icon="ext" disabled={rows.length === 0} onClick={exportTxt}>
            {t("export")}
          </Button>
        </div>

        {log.isLoading ? (
          <Skeleton />
        ) : log.isError ? (
          <LoadError onRetry={() => void log.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
        ) : rows.length === 0 ? (
          <Empty
            title={filtered ? t("noMatchTitle") : t("emptyTitle")}
            body={filtered ? t("noMatchBody") : t("emptyBody")}
            action={filtered ? { label: t("clear"), onClick: reset } : undefined}
          />
        ) : (
          <>
            <div className="tscroll" style={{ marginTop: 14 }}>
              <table className="tb" aria-label={t("tableLabel")}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "16%" }}>
                      {t("cols.when")}
                    </th>
                    <th scope="col" style={{ width: "18%" }}>
                      {t("cols.who")}
                    </th>
                    <th scope="col" style={{ width: "16%" }}>
                      {t("cols.dep")}
                    </th>
                    <th scope="col" style={{ width: "16%" }}>
                      {t("cols.action")}
                    </th>
                    <th scope="col" style={{ width: "34%" }}>
                      {t("cols.ref")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => {
                    const code = CODE.exec(e.target)?.[0]
                    return (
                      <tr key={e.id}>
                        <td className="wn">{when(e.createdAt)}</td>
                        <td>
                          <Who actor={e.actor} />
                        </td>
                        <td>
                          <span className="tag" style={{ color: inkOf(e.dep) }}>
                            {depLabel(e.dep)}
                          </span>
                        </td>
                        <td>
                          <span className={verb(e.action) === e.action ? "mono" : undefined} style={{ fontSize: 13 }}>
                            {verb(e.action)}
                          </span>
                        </td>
                        <td style={{ overflowWrap: "anywhere" }}>
                          {code ? (
                            <button type="button" className="plink" onClick={() => router.push(`${hrefOf("despacho/casos")}?id=${encodeURIComponent(code)}`)}>
                              {e.target}
                            </button>
                          ) : (
                            e.target
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {items.length < total && !q && <LoadMore count={PAGE} loading={log.isFetching} onClick={() => setPages((p) => p + 1)} />}
          </>
        )}
      </div>
    </div>
  )
}

/** True while the browser window is in front: polling pauses with it and resumes on return. */
function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === "visible")
    sync()
    document.addEventListener("visibilitychange", sync)
    return () => document.removeEventListener("visibilitychange", sync)
  }, [])
  return visible
}

/**
 * The newest ledger rows from every source, refetched every 5 s while this tab is mounted (so open),
 * the window is visible and it is not paused. Pausing freezes what is on screen: refetches from other
 * actions do not add lines until it is resumed.
 */
function VivoTab() {
  const t = useTranslations("boletin.despacho.auditoria.vivo")
  const td = useTranslations("boletin.despacho.auditoria.deps")
  const depLabel = (dep: string) => ((DEPS as readonly string[]).includes(dep) ? td(dep) : dep)
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const tTop = useTranslations("boletin.despacho.auditoria")
  const verb = useAuditVerb()
  const visible = useDocumentVisible()
  const [paused, setPaused] = useState(false)
  const [frozen, setFrozen] = useState<AuditEntry[] | null>(null)
  const [source, setSource] = useState<SourceId>("todo")
  const [text, setText] = useState("")
  const live = visible && !paused
  const feed = useAuditoria({ pageSize: LIVE_PAGE }, { refetchInterval: live ? POLL_MS : false, enabled: !paused || frozen === null, keepPrevious: true })
  const all = paused && frozen ? frozen : (feed.data?.items ?? [])
  const q = text.trim()
  const countOf = (s: SourceId) => (s === "todo" ? all.length : all.filter((e) => e.source === SOURCE_OF[s]).length)
  const rows = useMemo(
    () => all.filter((e) => (source === "todo" || e.source === SOURCE_OF[source]) && (!q || matches(e, q))),
    [all, source, q],
  )
  const filtered = source !== "todo" || q !== ""
  const time = (iso: string | Date) => format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit", second: "2-digit" })

  const togglePause = () => {
    if (paused) {
      setFrozen(null)
      setPaused(false)
    } else {
      setFrozen(feed.data?.items ?? [])
      setPaused(true)
    }
  }
  const exportTxt = () => {
    saveTxt(
      rows.map((e) => `${format.dateTime(new Date(e.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })} [${e.source}] ${actorText(e.actor, t("system"), tTop("reserved"))} · ${e.action} · ${e.target}`),
      `actividad-${new Date().toISOString().slice(0, 10)}.txt`,
    )
    shell.flash(t("exported", { count: rows.length }))
  }

  const state = paused ? "paused" : visible ? "live" : "hidden"

  return (
    <div className="page scroll" style={{ paddingTop: 0 }}>
      <div className="in">
        <div className="hstack" style={{ flexWrap: "wrap", gap: 12 }}>
          <Tag tone={state === "live" ? "ok" : "neu"}>
            <Dot on={state === "live"} /> {t(`state.${state}`)}
          </Tag>
          <span className="mut" style={{ fontSize: 13.5 }} role="status">
            {t(`stateText.${state}`)}
          </span>
          <span className="gb-grow" />
          <Button size="sm" aria-pressed={paused} onClick={togglePause}>
            {paused ? t("resume") : t("pause")}
          </Button>
          <Button size="sm" icon="ext" disabled={rows.length === 0} onClick={exportTxt}>
            {t("export")}
          </Button>
        </div>
        <div className="hstack" style={{ flexWrap: "wrap", margin: "14px 0 0" }}>
          <input className="inp" style={{ height: 38, maxWidth: 320 }} value={text} placeholder={t("searchPlaceholder")} aria-label={t("searchLabel")} onChange={(e) => setText(e.target.value)} />
          {filtered && (
            <Button
              tone="qui"
              size="sm"
              onClick={() => {
                setSource("todo")
                setText("")
              }}
            >
              {t("clear")}
            </Button>
          )}
        </div>
        <div className="chips" role="group" aria-label={t("sourceLabel")} style={{ marginTop: 10 }}>
          {SOURCES.map((s) => (
            <Chip key={s} pressed={source === s} count={countOf(s)} onClick={() => setSource(s)}>
              {t(`source.${s}`)}
            </Chip>
          ))}
        </div>

        {feed.isLoading ? (
          <Skeleton />
        ) : feed.isError && all.length === 0 ? (
          <LoadError onRetry={() => void feed.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
        ) : rows.length === 0 ? (
          <Empty title={filtered ? t("noMatchTitle") : t("emptyTitle")} body={filtered ? t("noMatchBody") : t("emptyBody")} />
        ) : (
          <div className="tscroll" style={{ marginTop: 14 }}>
            <table className="tb" aria-label={t("tableLabel")}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: "12%" }}>
                    {t("cols.time")}
                  </th>
                  <th scope="col" style={{ width: "12%" }}>
                    {t("cols.source")}
                  </th>
                  <th scope="col" style={{ width: "20%" }}>
                    {t("cols.who")}
                  </th>
                  <th scope="col" style={{ width: "56%" }}>
                    {t("cols.what")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td className="wn">{time(e.createdAt)}</td>
                    <td>
                      <Tag tone={e.source === SOURCE_OF.juego ? "gold" : "live"}>{e.source === SOURCE_OF.juego ? t("source.juego") : e.source === SOURCE_OF.app ? t("source.app") : e.source}</Tag>
                    </td>
                    <td>
                      <Who actor={e.actor} />
                    </td>
                    <td style={{ overflowWrap: "anywhere" }}>
                      <span className={verb(e.action) === e.action ? "mono" : undefined} style={{ fontSize: 13 }}>
                        {verb(e.action)}
                      </span>{" "}
                      · {e.target}
                      <span className="mut"> · {depLabel(e.dep)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
