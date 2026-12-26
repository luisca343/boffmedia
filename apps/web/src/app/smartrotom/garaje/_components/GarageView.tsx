"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { RoadGarage, ServiceAction } from "@/services/mcef/mcefApi"
import type { Plan, PlanPoint } from "@/components/smartrotom/vial"
import type { GarageDesk } from "../_hooks/useGarageService"
import type { FleetEntry, GaragePanel, GarageTab } from "../_types/fleet"
import { CatalogPage } from "./CatalogPage"
import { DeskMap } from "./DeskMap"
import { GarageNotice } from "./GarageNotice"
import { HistoryPage } from "./HistoryPage"
import { KeysPanel } from "./KeysPanel"
import { ParkingPanel } from "./ParkingPanel"
import { TowPanel } from "./TowPanel"
import { GjButton, GjIcon, GjPanelTop } from "./ui"
import { VehicleList } from "./VehicleList"
import { VehicleSheet } from "./VehicleSheet"
import { VehicleStage } from "./VehicleStage"

export type GarageViewProps = {
  garage: RoadGarage
  fleet: readonly FleetEntry[]
  selected: FleetEntry | null
  onSelect: (key: string) => void
  desk: GarageDesk
  plan: Plan | null
  player: PlanPoint | null
  busyMark: { ref: string; marking: boolean } | null
  onToggleMark: (ref: string, marked: boolean) => void
  onRoute: (ref: string) => void
  onOpenGps: () => void
  /** Failures and warnings about the garage itself, already translated. */
  notices?: React.ReactNode
  initialPanel?: GaragePanel
  initialTab?: GarageTab
}

const TABS: readonly GarageTab[] = ["mine", "catalog", "history"]

/** The frame of the app: name, sections and the way to the GPS. Every state of the screen sits under it. */
export function GarageFrame({ tab, tabs = TABS, onTab, onOpenGps, job, children }: { tab: GarageTab; tabs?: readonly GarageTab[]; onTab?: (tab: GarageTab) => void; onOpenGps?: () => void; job?: React.ReactNode; children: React.ReactNode }) {
  const t = useTranslations("garaje")
  return (
    <div className="gj-root">
      <header className="gj-top">
        <h1>{t("title")}</h1>
        {onTab ? (
          <nav aria-label={t("tabs.label")}>
            {tabs.map((key) => (
              <button key={key} type="button" aria-current={key === tab ? "page" : undefined} onClick={() => onTab(key)}>
                {t(`tabs.${key}`)}
              </button>
            ))}
          </nav>
        ) : null}
        {job}
        {onOpenGps ? (
          <button type="button" className="gj-gps" onClick={onOpenGps}>
            <GjIcon name="gps" />
            {t("openGps")}
          </button>
        ) : null}
      </header>
      {children}
    </div>
  )
}

/**
 * The whole garage. A list of every vehicle, the chosen one on its bay, and a panel that starts as its sheet and goes
 * one level in for parking, the tow truck and the keys. On a phone the list and the vehicle take turns.
 * It holds no server state: the screen and the catalogue mount the same view.
 */
export function GarageView({ garage, fleet, selected, onSelect, desk, plan, player, busyMark, onToggleMark, onRoute, onOpenGps, notices, initialPanel = "sheet", initialTab = "mine" }: GarageViewProps) {
  const t = useTranslations("garaje")
  const [tab, setTab] = React.useState<GarageTab>(initialTab)
  const [panel, setPanel] = React.useState<GaragePanel>(initialPanel)
  const [markedOnly, setMarkedOnly] = React.useState(false)
  const [open, setOpen] = React.useState(initialPanel !== "sheet")

  const index = selected ? fleet.indexOf(selected) : -1
  const { current } = desk
  const mark = busyMark && selected?.vehicle?.ref === busyMark.ref ? (busyMark.marking ? "marking" : "unmarking") : null

  const choose = (key: string) => {
    if (key !== selected?.key) onSelect(key)
    setPanel("sheet")
    setOpen(true)
  }
  const send = (action: ServiceAction, value?: string, name?: string) => desk.send(action, value, name)

  // The truck belongs to one vehicle; from anywhere else the bar leads back to it.
  const running = desk.vehicles.find((v) => v.active)
  const watching = tab === "mine" && panel === "tow" && running?.code === selected?.code
  const job =
    running && !watching ? (
      <button
        type="button"
        className="gj-running"
        onClick={() => {
          const entry = fleet.find((e) => e.code === running.code)
          if (!entry) return
          if (entry.key !== selected?.key) onSelect(entry.key)
          setTab("mine")
          setPanel("tow")
          setOpen(true)
        }}
      >
        <i aria-hidden />
        {t("job.banner", { model: running.model })}
      </button>
    ) : null

  const TITLES = {
    parking: selected?.state === "stored" ? t("parking.releaseTitle") : t("parking.storeTitle"),
    tow: current?.job ? t("tow.activeTitle") : t("tow.title"),
    keys: selected?.owned ? t("keys.title") : t("keys.myTitle"),
  }
  const mapped = selected && current && (panel === "parking" || (panel === "tow" && current.job !== undefined))

  return (
    <GarageFrame tab={tab} tabs={TABS.filter((key) => key === "mine" || (key === "catalog" ? garage.catalog?.length : garage.history))} onTab={setTab} onOpenGps={onOpenGps} job={job}>
      {notices}
      {tab === "catalog" ? <CatalogPage catalog={garage.catalog ?? []} /> : null}
      {tab === "history" ? <HistoryPage history={garage.history ?? []} /> : null}
      {tab === "mine" && !selected ? (
        garage.synced ? (
          <GarageNotice sign="01" title={t("states.emptyTitle")} body={t("states.emptyBody")} action={garage.catalog?.length ? <GjButton onClick={() => setTab("catalog")}>{t("states.emptyAction")}</GjButton> : undefined} />
        ) : (
          <GarageNotice busy title={t("states.syncing")} body={t("states.syncingBody")} />
        )
      ) : null}
      {tab === "mine" && selected ? (
        <div className="gj-body" data-open={open || undefined} data-panel={panel} data-map={mapped || undefined}>
          <VehicleList fleet={fleet} selectedKey={selected.key} onSelect={choose} markedOnly={markedOnly} onMarkedOnlyChange={setMarkedOnly} truncated={garage.truncated} />
          <main className="gj-main">
            {mapped ? (
              <DeskMap entry={selected} index={index} frame={current} plan={plan} player={player} mode={panel === "parking" ? "parking" : "tow"} />
            ) : (
              <VehicleStage entry={selected} index={index} info={garage.catalog?.find((m) => m.name === selected.model)} onBack={() => setOpen(false)} />
            )}
          </main>
          <aside className="gj-panel" aria-label={t("sheet.label")}>
            {panel === "sheet" ? (
              <VehicleSheet entry={selected} index={index} plan={plan} player={player} desk={desk.available} jobActive={running?.code === selected.code && running !== undefined} busy={mark} onRoute={onRoute} onToggleMark={onToggleMark} onOpen={setPanel} />
            ) : (
              <>
                <GjPanelTop title={TITLES[panel]} vehicle={selected.model} back={t("sheet.back")} onBack={() => setPanel("sheet")} />
                {desk.notice ? (
                  <div role="status" className="gj-said" data-kind={desk.notice.kind}>
                    <p>{desk.notice.kind === "denied" && desk.notice.text ? desk.notice.text : t(`desk.notice.${desk.notice.kind}`)}</p>
                    {desk.notice.kind === "lost" ? (
                      <button type="button" className="gj-link" onClick={desk.refresh}>
                        {t("desk.refresh")}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {!current ? (
                  <div className="gj-panel-body">
                    <p role="status" className="gj-lead">
                      {desk.available ? t("desk.loading") : t("action.off")}
                    </p>
                  </div>
                ) : panel === "parking" ? (
                  <ParkingPanel entry={selected} frame={current} blocked={desk.blocked} plan={plan} onSend={send} />
                ) : panel === "tow" ? (
                  <TowPanel frame={current} blocked={desk.blocked} onSend={send} />
                ) : (
                  <KeysPanel key={selected.key} entry={selected} frame={current} blocked={desk.blocked} onSend={send} />
                )}
              </>
            )}
          </aside>
        </div>
      ) : null}
    </GarageFrame>
  )
}
