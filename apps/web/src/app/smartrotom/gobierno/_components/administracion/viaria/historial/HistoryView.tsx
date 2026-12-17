"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, Tag } from "@/app/smartrotom/gobierno/_components/boletin"
import { ViewFrame } from "../ui/ViewFrame"
import { ViariaStatus } from "../ui/ViariaStatus"
import { AuditDiff } from "../ui/AuditDiff"
import { actionSlug } from "@/app/smartrotom/gobierno/_utils/viaria/actions"
import { filterAudit, newestFirst, objectExists, pageOf, roadCodeOf } from "@/app/smartrotom/gobierno/_utils/viaria/history"
import { buildHistoryExport } from "@/app/smartrotom/gobierno/_utils/viaria/historyExport"
import type { AuditChange, Network } from "@/app/smartrotom/gobierno/_types/viaria"

export interface HistoryViewState {
  query: string
  page: number
  /** Version of the selected entry. Null = the newest entry, as the 84 opens the ledger. */
  selected: number | null
}

export const initialHistoryState: HistoryViewState = { query: "", page: 1, selected: null }

const PAGE_SIZE = 8
const WORK_STATES = ["scheduled", "active", "paused", "finished", "cancelled"] as const
const ISSUE_STATES = ["pending", "review", "resolved"] as const
const ASSET_STATES = ["operational", "damaged", "missing", "removed"] as const
const CAUSE_KINDS = ["manual", "work", "issue", "cut", "legacy"] as const
const OWNERS = ["teras", "municipio", "concesion"] as const
const CATEGORIES = ["autopista", "nacional", "comarcal", "rural", "urbana"] as const

export interface HistoryViewProps {
  net: Network
  state: HistoryViewState
  onChange: (state: HistoryViewState) => void
  idPrefix: string
  /** Name of the scope exported with the file, e.g. «Red viaria · todos los tramos». */
  scopeLabel: string
  onOpenObject?: (targetId: string) => void
  /** Receives the sanitized JSON of the filtered list. The caller decides where it goes. */
  onExport?: (json: string) => void
}

/**
 * Historial: the ledger of every committed action, newest first, as the 84 writes it: a table with the search, the
 * chosen entry filed beside it with its before and after values, and the sanitized export of the filtered list.
 * Read only: nothing here imports or restores.
 */
export function HistoryView(p: HistoryViewProps) {
  const t = useTranslations("boletin.viaria.history")
  const tAction = useTranslations("boletin.viaria.history.actions")
  const tValue = useTranslations("boletin.viaria.history.values")
  const tWork = useTranslations("boletin.viaria.works.view.states")
  const tIssue = useTranslations("boletin.viaria.incidents.state")
  const tAsset = useTranslations("boletin.viaria.incidents.assetState")
  const tCause = useTranslations("boletin.viaria.cause")
  const tOwner = useTranslations("boletin.viaria.owner")
  const tCategory = useTranslations("boletin.viaria.category")
  const tDirection = useTranslations("boletin.viaria.direction")

  const labelOf = (action: string) => tAction(actionSlug(action))
  const all = React.useMemo(() => newestFirst(p.net.audit), [p.net.audit])
  const filtered = filterAudit(p.net, all, p.state.query, labelOf)
  const page = pageOf(filtered, p.state.page, PAGE_SIZE)
  const selected = p.state.selected === null ? (all[0] ?? null) : (all.find((e) => e.version === p.state.selected) ?? null)
  const set = (patch: Partial<HistoryViewState>) => p.onChange({ ...p.state, ...patch })
  /** The row shows the clock only (HH:MM as written); the full stamp and its zone stay in the file. */
  const clockOf = (at: string) => at.match(/T(\d{2}:\d{2})/)?.[1] ?? at
  const zoneOf = (at: string) => (/(Z|[+-]\d{2}:?\d{2})$/.test(at) ? t("zoneStated") : t("zoneServer"))

  /** The value of one change as a reader sees it. The log stores codes; they are translated here, never in the domain. */
  const localize = (change: AuditChange): AuditChange => {
    const show = (field: string, value: string | null): string | null => {
      if (value === null) return null
      if (field === "state") {
        if ((WORK_STATES as readonly string[]).includes(value)) return tWork(value as (typeof WORK_STATES)[number])
        if ((ISSUE_STATES as readonly string[]).includes(value)) return tIssue(value as (typeof ISSUE_STATES)[number])
        if ((ASSET_STATES as readonly string[]).includes(value)) return tAsset(value as (typeof ASSET_STATES)[number])
        return value
      }
      if (field === "cut" || field === "advertised") return value === "true" ? tValue("yes") : tValue("no")
      if (field === "closure") return value === "work" ? tValue("closureWork") : value
      if (field === "cause") {
        const [kind, segmentId] = value.split(":")
        return (CAUSE_KINDS as readonly string[]).includes(kind) ? tValue("cause", { kind: tCause(kind as (typeof CAUSE_KINDS)[number]), segment: segmentId ?? "" }) : value
      }
      if (field === "owner") return (OWNERS as readonly string[]).includes(value) ? tOwner(value as (typeof OWNERS)[number]) : value
      if (field === "category") return (CATEGORIES as readonly string[]).includes(value) ? tCategory(value as (typeof CATEGORIES)[number]) : value
      if (field === "direction") return ["both", "ab", "ba"].includes(value) ? tDirection(value as "both") : value
      return value
    }
    return { field: change.field, before: show(change.field, change.before), after: show(change.field, change.after) }
  }

  const exportNow = () => p.onExport?.(buildHistoryExport(filtered, { scope: p.scopeLabel, networkVersion: p.net.version }))
  const entry = selected

  const header = (
    <input
      type="search"
      aria-label={t("search")}
      placeholder={t("searchHint")}
      value={p.state.query}
      onChange={(e) => set({ query: e.target.value, page: 1 })}
      className="h-[38px] w-[300px] px-3"
      style={{ background: "var(--p)", border: "1px solid #aaa48f", fontSize: 15 }}
    />
  )

  const body = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid shrink-0 grid-cols-[98px_98px_minmax(0,1fr)_200px] items-center px-6 py-3" style={{ borderBottom: "1px solid var(--h)", background: "var(--g)" }}>
        <span className="kick">{t("col.version")}</span>
        <span className="kick">{t("col.time")}</span>
        <span className="kick">{t("col.action")}</span>
        <span className="kick">{t("col.actor")}</span>
      </div>
      <ol aria-label={t("ledger")} className="min-h-0 flex-1 overflow-auto">
        {page.items.length === 0 ? <li className="p-6 text-sm">{t("none")}</li> : null}
        {page.items.map((e) => {
          const focus = e.version === entry?.version
          return (
            <li key={e.version}>
              <button
                type="button"
                id={`${p.idPrefix}-entry-${e.version}`}
                aria-current={focus ? "true" : undefined}
                onClick={() => set({ selected: e.version })}
                className="grid w-full grid-cols-[98px_98px_minmax(0,1fr)_200px] items-center px-6 py-4 text-left"
                style={{ borderBottom: "1px solid var(--h)", background: focus ? "#e5eee2" : "transparent", borderLeft: focus ? "4px solid var(--ok)" : "4px solid transparent", paddingLeft: focus ? 20 : 24 }}
              >
                <b className="mono">v{e.version}</b>
                <span className="mono" style={{ fontSize: 13 }}>{clockOf(e.at)}</span>
                <span className="flex min-w-0 flex-col">
                  <b>{labelOf(e.action)}</b>
                  <small style={{ color: "var(--m)", overflowWrap: "anywhere" }}>{roadCodeOf(p.net, e.targetId) || "—"}</small>
                </span>
                <span className="text-sm" style={{ color: "var(--m)", overflowWrap: "anywhere" }}>{e.actor}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )

  const footer = (
    <nav aria-label={t("pages")} className="flex w-full items-center justify-between gap-2 py-2 text-sm">
      <Button size="sm" disabled={page.page <= 1} onClick={() => set({ page: page.page - 1 })}>{t("previous")}</Button>
      <span className="mono">{t("pageOf", { page: page.page, pages: page.pages })}</span>
      <Button size="sm" disabled={page.page >= page.pages} onClick={() => set({ page: page.page + 1 })}>{t("next")}</Button>
    </nav>
  )

  const inspector = entry ? (
    <article className="flex flex-col gap-4" aria-labelledby={`${p.idPrefix}-detail`}>
      <div>
        <p className="kick" style={{ margin: 0 }}>{t("registry", { version: entry.version })}</p>
        <h2 id={`${p.idPrefix}-detail`} className="h2" style={{ margin: "4px 0 0" }}>{labelOf(entry.action)}</h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>
          {roadCodeOf(p.net, entry.targetId) || "—"} · {entry.at} · {zoneOf(entry.at)}
        </p>
      </div>
      <p style={{ margin: 0, padding: "12px 14px", background: "#f3edda", borderLeft: "3px solid #967224", fontSize: 15 }}>{entry.reason || t("noReason")}</p>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt style={{ color: "var(--m)" }}>{t("scope")}</dt>
        <dd style={{ margin: 0 }}>{p.scopeLabel}</dd>
        <dt style={{ color: "var(--m)" }}>{t("actor")}</dt>
        <dd style={{ margin: 0 }}>{entry.actor}</dd>
        <dt style={{ color: "var(--m)" }}>{t("applied")}</dt>
        <dd style={{ margin: 0 }}>{t("appliedIn", { version: entry.version })}</dd>
      </dl>
      <div>
        <h3 className="h3" style={{ fontSize: 22, margin: "0 0 4px" }}>{t("beforeAfter")}</h3>
        <AuditDiff changes={entry.changes.map(localize)} />
      </div>
      <p className="mut" style={{ margin: 0, fontSize: 13 }}>{t("notice", { version: entry.version })}</p>
      {!objectExists(p.net, entry.targetId) ? <Tag tone="neu">{t("objectGone")}</Tag> : null}
    </article>
  ) : (
    <p className="text-sm" style={{ color: "var(--m)" }}>{t("pickOne")}</p>
  )

  const bar = entry && objectExists(p.net, entry.targetId) && p.onOpenObject ? (
    <Button onClick={() => p.onOpenObject?.(entry.targetId)}>{t("openCurrent")}</Button>
  ) : undefined

  return (
    <ViewFrame
      title={t("title")}
      sectionTitle={t("ledger")}
      header={header}
      body={body}
      footer={footer}
      inspector={inspector}
      bar={bar}
      inspectorLabel={t("ledger")}
      status={<ViariaStatus net={p.net} actions={<Button size="sm" onClick={exportNow} disabled={!p.onExport || filtered.length === 0}>{t("export")}</Button>} />}
    />
  )
}
