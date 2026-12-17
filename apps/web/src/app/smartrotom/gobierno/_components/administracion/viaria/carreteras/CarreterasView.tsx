"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { ViewFrame } from "../ui/ViewFrame"
import { ViariaStatus } from "../ui/ViariaStatus"
import { RoadStatus } from "../ui/RoadStatus"
import { PlanoMap } from "../plano/PlanoMap"
import { RoadForm } from "./RoadForm"
import { Button, Facts, SelectField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network, Road } from "@/app/smartrotom/gobierno/_types/viaria"
import { isClosed } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { roadTotals, segmentsOfRoad, roadFromDraft, type RoadDraft } from "@/app/smartrotom/gobierno/_utils/viaria/roads"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import { FIT, type Viewport } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"

export interface CarreterasState {
  roadId: string | null
  editing: "new" | "edit" | null
  viewport: Viewport
}

export const initialCarreterasState: CarreterasState = { roadId: null, editing: null, viewport: FIT }

export interface CarreterasViewProps {
  net: Network
  state: CarreterasState
  onChange: (next: CarreterasState) => void
  idPrefix: string
  /** Saves a new or edited road. Returns a message when Roads refuses it, null when saved. Omitted = read only. */
  onSaveRoad?: (road: Road) => string | null | Promise<string | null>
  onOpenSegment?: (segmentId: string) => void
}

/**
 * The road catalogue: one road at a time, its segments highlighted on the plan, its category, owner, requested
 * speed, totals and segment list. Creating or editing a road is a form; building nodes and segments is not
 * offered here, because it needs a project and a terrain check.
 */
export function CarreterasView({ net, state, onChange, idPrefix, onSaveRoad, onOpenSegment }: CarreterasViewProps) {
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const t = useTranslations("boletin.viaria.carreteras")
  const tc = useTranslations("boletin.viaria.category")
  const to = useTranslations("boletin.viaria.owner")
  const road = state.roadId ? net.roads.find((r) => r.id === state.roadId) : net.roads[0]
  const closedBoth = (id: string) => isClosed(net, id, "ab") || isClosed(net, id, "ba")
  const totals = road ? roadTotals(net, road.id, closedBoth) : null
  const segs = road ? segmentsOfRoad(net, road.id) : []
  const nodeName = (id: string) => net.nodes.find((n) => n.id === id)?.name ?? id

  const header = (
    <>
      <SelectField
        label={t("selector")}
        value={road?.id ?? ""}
        onChange={(v) => onChange({ ...state, roadId: v, editing: null })}
        options={net.roads.map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` }))}
      />
      <span className="gb-grow" />
      {onSaveRoad && (
        <Button tone="civ" onClick={() => onChange({ ...state, editing: "new" })}>
          {t("newRoad")}
        </Button>
      )}
    </>
  )

  const body = (
    <PlanoMap
      net={net}
      idPrefix={idPrefix}
      label={t("mapLabel")}
      selectedSegmentId={null}
      selectedNodeId={null}
      route={[]}
      alternative={[]}
      roadHighlight={road?.id ?? null}
      layers={{ inventory: false, incidents: false, works: false }}
      viewport={state.viewport}
      onViewport={(viewport) => onChange({ ...state, viewport })}
      onSelectSegment={(id) => onOpenSegment?.(id)}
      onSelectNode={() => undefined}
    />
  )

  const inspector = !road ? (
    <div className="flex flex-col gap-3">
      <h2 className="h2" style={{ margin: 0 }}>{t("empty")}</h2>
      <p className="mut" style={{ margin: 0 }}>{t("emptyBody")}</p>
    </div>
  ) : state.editing ? (
    <RoadForm
      initial={state.editing === "edit" ? { code: road.code, name: road.name, category: road.category, owner: road.owner, speed: road.requestedSpeed == null ? "" : String(road.requestedSpeed) } : emptyDraft}
      roads={net.roads}
      editingId={state.editing === "edit" ? road.id : null}
      onCancel={() => onChange({ ...state, editing: null })}
      busy={saving}
      serverError={saveError}
      onSubmit={(draft: RoadDraft) => {
        const next = roadFromDraft(draft, state.editing === "edit" ? road.id : newRoadId(net))
        setSaving(true)
        void Promise.resolve(onSaveRoad?.(next)).then((error) => {
          setSaving(false)
          setSaveError(error ?? null)
          if (!error) onChange({ ...state, editing: null, roadId: state.editing === "edit" ? road.id : null })
        })
      }}
    />
  ) : (
    <div className="flex flex-col gap-6">
      <div>
        <p className="kick" style={{ margin: 0 }}>
          {t("kicker", { code: road.code })}
        </p>
        <h2 className="h2" style={{ margin: "4px 0 0" }}>
          {road.name}
        </h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>
          {tc(road.category)} · {to(road.owner)}
        </p>
      </div>
      <Facts
        items={[
          { label: t("totalBlocks"), value: `${totals?.length ?? 0} bq` },
          { label: t("speed"), value: road.requestedSpeed == null ? t("noSpeed") : `${road.requestedSpeed} km/h` },
          { label: t("segmentCount"), value: String(totals?.count ?? 0) },
        ]}
      />
      <p className="mut" style={{ margin: 0 }}>
        {t("speedNote")} {t("ownerNote")}
      </p>
      <div>
        <h3 className="h3" style={{ fontSize: 22, margin: "0 0 8px" }}>
          {t("segments")}
        </h3>
        {segs.length === 0 && <p className="mut">{t("noSegments")}</p>}
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {segs.map((s) => (
            <li key={s.id}>
              <button type="button" className="line" style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 10, padding: "10px 0" }} onClick={() => onOpenSegment?.(s.id)}>
                <span>
                  {nodeName(s.from)} – {nodeName(s.to)}
                </span>
                <span className="mono" style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  {s.length} bq <RoadStatus status={segmentStatus(net, s.id)} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="mut" style={{ margin: 0, fontSize: 12 }}>
        {t("closedCount", { count: totals?.closed ?? 0 })}
      </p>
      <p className="mut" style={{ margin: 0 }}>
        {t("outOfScope")}
      </p>
    </div>
  )

  const bar = road && onSaveRoad && !state.editing ? (
    <Button tone="civ" onClick={() => onChange({ ...state, editing: "edit" })}>
      {t("editRoad")}
    </Button>
  ) : undefined

  return (
    <ViewFrame title={t("title")} sectionTitle={t("sectionTitle")} header={header} body={body} inspector={inspector} bar={bar} inspectorLabel={t("inspector")} status={<ViariaStatus net={net} />} />
  )
}

const emptyDraft: RoadDraft = { code: "", name: "", category: "nacional", owner: "teras", speed: "" }

function newRoadId(net: Network): string {
  let max = 0
  for (const r of net.roads) {
    const n = Number(r.id.replace(/^r/, ""))
    if (Number.isInteger(n) && n > max) max = n
  }
  return `r${max + 1}`
}
