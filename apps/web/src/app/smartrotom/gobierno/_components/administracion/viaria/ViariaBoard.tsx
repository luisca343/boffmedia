"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, Empty, Icon, LoadError, Skeleton, Tabs } from "@/app/smartrotom/gobierno/_components/boletin"
import type { DeskStatus, ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { VIARIA_TABS, type ViariaTab } from "@/app/smartrotom/gobierno/_utils/viaria/tabs"
import { ConservacionView } from "./conservacion/ConservacionView"
import { HistorialView } from "./historial/HistorialView"
import { PlanoView } from "./plano/PlanoView"
import { SenalesView } from "./senales/SenalesView"
import type { Goto, ReportSeed, ViariaState } from "./state"
import { Problem, useOrder } from "./ui"
import { ViasView } from "./vias/ViasView"

/** The sections that are about the network itself. The signs and the history live in the registers. */
const NEEDS_GAME: readonly ViariaTab[] = ["plano", "vias", "conservacion"]

/**
 * «Red viaria» whole: its title, its five sections and the one that is open. It draws from a desk and gives orders to
 * it, and knows nothing of where the desk comes from: the app fills it live, the catalogue with sample data.
 */
export function ViariaBoard({
  tab,
  onTab,
  desk,
  roads,
  registers,
  onRetry,
  state,
  onState,
  guard,
  onDirty,
  say,
  onDownload,
}: {
  tab: ViariaTab
  onTab: (tab: ViariaTab) => void
  desk: ViariaDesk
  roads: DeskStatus
  registers: DeskStatus
  onRetry: () => void
  state: ViariaState
  onState: (patch: Partial<ViariaState>) => void
  /** Asks before unsaved text is lost, then goes on. */
  guard: (proceed: () => void) => void
  onDirty: (dirty: boolean) => void
  say: (message: string) => void
  onDownload: (json: string) => void
}) {
  const t = useTranslations("boletin.viaria")
  const [report, setReport] = React.useState<ReportSeed | null>(null)
  const pending = useOrder()

  const goto: Goto = (to) =>
    guard(() => {
      if (to.tab === "plano") onState({ plano: { ...state.plano, pick: to.pick, trip: null } })
      if (to.tab === "vias") onState({ vias: { roadId: to.roadId, open: true } })
      if (to.tab === "senales") onState({ senales: { ...state.senales, filter: "all", key: to.key, open: true } })
      if (to.tab === "conservacion") onState({ conservacion: { ...state.conservacion, key: to.key, open: true } })
      if (to.tab === "new-report") setReport({ segmentId: to.segmentId, assetId: to.assetId ?? null })
      onTab(to.tab === "new-report" ? "conservacion" : to.tab)
    })

  const section = () => {
    if (registers === "error" || (roads === "error" && NEEDS_GAME.includes(tab))) return <LoadError onRetry={onRetry} />
    if (registers === "loading" || (roads === "loading" && tab !== "historial")) return <Skeleton />
    if (!desk.live && NEEDS_GAME.includes(tab)) return <Empty title={t("offline.title")} body={t("offline.body")} action={{ label: t("offline.retry"), onClick: onRetry }} />
    switch (tab) {
      case "plano":
        return <PlanoView desk={desk} state={state.plano} onChange={(plano) => onState({ plano })} onGoto={goto} say={say} />
      case "vias":
        return <ViasView desk={desk} state={state.vias} onChange={(vias) => onState({ vias })} onGoto={goto} say={say} />
      case "senales":
        return <SenalesView desk={desk} state={state.senales} onChange={(senales) => onState({ senales })} onGoto={goto} say={say} guard={guard} onDirty={onDirty} />
      case "conservacion":
        return <ConservacionView desk={desk} state={state.conservacion} onChange={(conservacion) => onState({ conservacion })} onGoto={goto} say={say} report={report} onReport={setReport} />
      case "historial":
        return <HistorialView net={desk.net} state={state.historial} onChange={(historial) => onState({ historial })} onGoto={goto} onDownload={onDownload} />
    }
  }

  return (
    <div className="vi">
      <header className="vi-head">
        <h1 className="h1">{t("title")}</h1>
        <Tabs idBase="gb-viaria" label={t("title")} value={tab} items={VIARIA_TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))} onChange={(next) => guard(() => onTab(next as ViariaTab))} />
      </header>
      {desk.pending.length > 0 && tab !== "historial" ? (
        <div className="vi-pending" role="status">
          <Icon name="warn" />
          <div className="gb-grow">
            <b>{t("closure.pendingTitle")}</b>
            {desk.pending.map((p) => (
              <p key={p.key}>{p.text}</p>
            ))}
            <Problem>{pending.problem}</Problem>
          </div>
          <Button size="sm" disabled={desk.busy || desk.locked !== null} onClick={() => void pending.give(desk.retryPending(), () => say(t("closure.applied")))}>{t("closure.retry")}</Button>
        </div>
      ) : null}
      {desk.unplaced > 0 && (tab === "senales" || tab === "conservacion") ? <p className="vi-unplaced-note">{t("api.unplaced", { count: desk.unplaced })}</p> : null}
      <div role="tabpanel" id="gb-viaria-panel" aria-labelledby={`gb-viaria-${tab}`} className="vi-panel">
        {section()}
      </div>
    </div>
  )
}
