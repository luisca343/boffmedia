"use client"

import * as React from "react"
import { useFormatter, useTranslations } from "next-intl"
import { RoadShield } from "@/components/smartrotom/vial"
import { Button, ChipGroup, Empty } from "@/app/smartrotom/gobierno/_components/boletin"
import type { AuditChange, AuditEntry, Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { actionSlug } from "@/app/smartrotom/gobierno/_utils/viaria/actions"
import { entryRoad, familyOf, issueKey, LEDGER_FILTERS, workKey, type LedgerFilter } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { filterAudit, newestFirst } from "@/app/smartrotom/gobierno/_utils/viaria/history"
import { buildHistoryExport } from "@/app/smartrotom/gobierno/_utils/viaria/historyExport"
import type { Goto, ViariaState } from "../state"
import { useChangeText } from "./useChangeText"

const PAGE = 40

/** Everything that was done to the network, newest first: what changed, from what to what, who did it and why. */
export function HistorialView({ net, state, onChange, onGoto, onDownload }: { net: Network; state: ViariaState["historial"]; onChange: (next: ViariaState["historial"]) => void; onGoto: Goto; onDownload: (json: string) => void }) {
  const t = useTranslations("boletin.viaria.historial")
  const ta = useTranslations("boletin.viaria.history.actions")
  const format = useFormatter()
  const changes = useChangeText()
  const id = React.useId()
  const [shown, setShown] = React.useState(PAGE)
  const label = (action: string) => ta(actionSlug(action) as Parameters<typeof ta>[0])
  const all = React.useMemo(() => newestFirst(net.audit), [net.audit])
  const kept = filterAudit(net, state.filter === "all" ? all : all.filter((e) => familyOf(e.action) === state.filter), state.query, label)

  const when = (at: string) => {
    const date = new Date(at)
    return Number.isNaN(date.getTime()) ? at : format.dateTime(date, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  }
  const target = (e: AuditEntry): (() => void) | null => {
    const work = familyOf(e.action) === "works" ? net.works.find((w) => w.id === e.targetId) : undefined
    if (work) return () => onGoto({ tab: "conservacion", key: work.issueId ? issueKey(work.issueId) : workKey(work.id) })
    if (familyOf(e.action) === "reports" && net.issues.some((i) => i.id === e.targetId)) return () => onGoto({ tab: "conservacion", key: issueKey(e.targetId) })
    if (net.roads.some((r) => r.id === e.targetId)) return () => onGoto({ tab: "vias", roadId: e.targetId })
    return null
  }

  return (
    <div className="page scroll vi-ledger">
      <div className="vi-ledger-top">
        <ChipGroup label={t("filter.label")} value={state.filter} onChange={(filter) => onChange({ ...state, filter: filter as LedgerFilter })} options={LEDGER_FILTERS.map((f) => ({ id: f, label: t(`filter.${f}`) }))} />
        <label className="sr-only" htmlFor={id}>{t("search")}</label>
        <input id={id} type="search" className="inp" placeholder={t("searchHint")} value={state.query} onChange={(e) => onChange({ ...state, query: e.target.value })} />
        <Button size="sm" disabled={kept.length === 0} onClick={() => onDownload(buildHistoryExport(kept, { scope: t("scope"), networkVersion: net.version }))}>{t("download")}</Button>
      </div>
      {kept.length === 0 ? (
        <Empty title={all.length === 0 ? t("noneTitle") : t("noMatch")} body={all.length === 0 ? t("noneBody") : t("noMatchBody")} />
      ) : (
        <table className="tb vi-table">
          <caption className="sr-only">{t("caption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("when")}</th>
              <th scope="col">{t("road")}</th>
              <th scope="col">{t("what")}</th>
              <th scope="col">{t("before")}</th>
              <th scope="col">{t("after")}</th>
              <th scope="col">{t("who")}</th>
            </tr>
          </thead>
          <tbody>
            {kept.slice(0, shown).map((e) => {
              const road = entryRoad(net, e)
              const go = target(e)
              return (
                <tr key={e.version}>
                  <td className="wn">{when(e.at)}</td>
                  <td>{road ? <RoadShield code={road} /> : <span className="mut">—</span>}</td>
                  <td>{go ? <button type="button" className="vi-link" onClick={go}>{label(e.action)}</button> : <b>{label(e.action)}</b>}</td>
                  <Values label={t("before")} changes={changes(e.changes)} side="before" />
                  <Values label={t("after")} changes={changes(e.changes)} side="after" />
                  <td>
                    <b>{e.actor || "—"}</b>
                    {e.reason ? <div className="mut">{e.reason}</div> : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {kept.length > shown ? <Button onClick={() => setShown(shown + PAGE)}>{t("more", { count: Math.min(PAGE, kept.length - shown) })}</Button> : null}
    </div>
  )
}

function Values({ changes, side, label }: { changes: AuditChange[]; side: "before" | "after"; label: string }) {
  const known = changes.filter((c) => c[side] !== null)
  return (
    <td data-label={label} className={side === "before" ? "mut" : undefined}>
      {known.length === 0 ? "—" : known.map((c) => <span key={c.field}>{c.field ? `${c.field}: ${c[side]}` : c[side]}</span>)}
    </td>
  )
}
