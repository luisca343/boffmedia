"use client"

import { useRef } from "react"
import { useTranslations } from "next-intl"
import { ViewFrame } from "../ui/ViewFrame"
import { openIssueForAsset } from "@/app/smartrotom/gobierno/_utils/viaria/issues"
import { ViariaStatus } from "../ui/ViariaStatus"
import { PlanoMap } from "../plano/PlanoMap"
import { AssetFile } from "./AssetFile"
import { Button, Empty, SelectField, Seg } from "@/app/smartrotom/gobierno/_components/boletin"
import type { AssetState, Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { assetsOnSegment } from "@/app/smartrotom/gobierno/_utils/viaria/assets"
import { FIT, type Viewport } from "@/app/smartrotom/gobierno/_utils/viaria/geometry"

export interface InventarioState {
  assetId: string | null
  segmentId: string | null
  viewport: Viewport
  list: boolean
}

export const initialInventarioState: InventarioState = { assetId: null, segmentId: null, viewport: FIT, list: false }

/** The starting selection: the first element of the inventory, opened in its file, as the 84 does. */
export function startInventario(net: Network): InventarioState {
  return { ...initialInventarioState, assetId: net.assets[0]?.id ?? null }
}

export interface InventarioViewProps {
  net: Network
  state: InventarioState
  onChange: (next: InventarioState) => void
  idPrefix: string
  onChangeState?: (assetId: string, state: AssetState) => string | null | Promise<string | null>
  onWithdraw?: (assetId: string) => string | null | Promise<string | null>
  onOpenPart?: (assetId: string, issueId: string | null) => void
  onOpenSign?: (signId: string) => void
  /** Adds an item on a segment without any. Omitted = no add control. */
  onAddAsset?: (segmentId: string) => void
}

/**
 * The inventory of a road: every item drawn at its place on the plan, or listed by segment. The file of the
 * chosen item opens beside the plan. A segment with no items offers the first one to be added.
 */
export function InventarioView({ net, state, onChange, idPrefix, onChangeState, onWithdraw, onOpenPart, onOpenSign, onAddAsset }: InventarioViewProps) {
  const t = useTranslations("boletin.viaria.inventario")
  const asset = state.assetId ? net.assets.find((a) => a.id === state.assetId) : undefined
  const segment = state.segmentId ? net.segments.find((s) => s.id === state.segmentId) : undefined
  const inspectorRef = useRef<HTMLDivElement>(null)
  // The number the plan prints: the item's place in the inventory (01, 02…), the same in the selector and the kicker.
  const numberOf = (id: string) => String(net.assets.findIndex((x) => x.id === id) + 1).padStart(2, "0")
  const label = (id: string) => {
    const a = net.assets.find((x) => x.id === id)
    if (!a) return id
    const s = net.segments.find((x) => x.id === a.segmentId)
    const road = s ? net.roads.find((r) => r.id === s.roadId) : undefined
    return `${t(`kind.${a.kind}`)} · ${road?.code ?? "—"}`
  }

  const header = (
    <>
      <SelectField
        label={t("item")}
        value={asset?.id ?? ""}
        onChange={(v) => onChange({ ...state, assetId: v || null, segmentId: null })}
        options={[{ value: "", label: t("chooseItem") }, ...net.assets.map((a) => ({ value: a.id, label: `${numberOf(a.id)} · ${label(a.id)}` }))]}
      />
      <Seg
        label={t("view")}
        value={state.list ? "list" : "map"}
        onChange={(v) => onChange({ ...state, list: v === "list" })}
        options={[
          { id: "map", label: t("viewMap") },
          { id: "list", label: t("viewList") },
        ]}
      />
      <span className="gb-grow" />
    </>
  )

  const body = state.list ? (
    <ul className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0, overflow: "auto", maxHeight: "100%" }}>
      {net.segments.map((s) => {
        const items = assetsOnSegment(net, s.id)
        return (
          <li key={s.id} style={{ borderBottom: "1px solid var(--h2)", padding: "10px 20px" }}>
            <strong>
              {net.nodes.find((n) => n.id === s.from)?.name ?? s.from} – {net.nodes.find((n) => n.id === s.to)?.name ?? s.to}
            </strong>
            <ul style={{ listStyle: "none", margin: "4px 0 0", padding: 0 }}>
              {items.map((a) => (
                <li key={a.id}>
                  <button type="button" className="line" style={{ width: "100%", textAlign: "left", padding: "6px 0" }} aria-pressed={a.id === state.assetId} onClick={() => onChange({ ...state, assetId: a.id, segmentId: s.id })}>
                    {t(`kind.${a.kind}`)} · {t(`assetState.${a.state}`)}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ul>
  ) : (
    <PlanoMap
      net={net}
      idPrefix={idPrefix}
      label={t("mapLabel")}
      selectedSegmentId={state.segmentId}
      selectedNodeId={null}
      route={[]}
      alternative={[]}
      layers={{ inventory: true, incidents: false, works: false }}
      viewport={state.viewport}
      onViewport={(viewport) => onChange({ ...state, viewport })}
      onSelectSegment={(id) => onChange({ ...state, segmentId: id, assetId: null })}
      onSelectNode={() => undefined}
      onSelectMark={(kind, id) => kind === "asset" && onChange({ ...state, assetId: id, segmentId: null })}
    />
  )

  const inspector = asset ? (
    <div ref={inspectorRef}>
      <AssetFile net={net} asset={asset} onSelectAsset={(id) => onChange({ ...state, assetId: id })} onChangeState={onChangeState} onWithdraw={onWithdraw} onOpenPart={onOpenPart} onOpenSign={onOpenSign} />
    </div>
  ) : segment ? (
    <div className="flex flex-col gap-4">
      <h2 className="h2" style={{ margin: 0 }}>
        {net.nodes.find((n) => n.id === segment.from)?.name ?? segment.from} – {net.nodes.find((n) => n.id === segment.to)?.name ?? segment.to}
      </h2>
      {assetsOnSegment(net, segment.id).length === 0 ? (
        <Empty title={t("noneTitle")} body={t("noneBody")} action={onAddAsset ? { label: t("add"), onClick: () => onAddAsset(segment.id) } : undefined} />
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {assetsOnSegment(net, segment.id).map((a) => (
            <li key={a.id}>
              <button type="button" className="line" style={{ width: "100%", textAlign: "left", padding: "10px 0" }} onClick={() => onChange({ ...state, assetId: a.id })}>
                {t(`kind.${a.kind}`)} · {t(`assetState.${a.state}`)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  ) : (
    <p className="mut" style={{ margin: 0 }}>
      {t("selectHint")}
    </p>
  )

  return (
    <ViewFrame
      title={t("title")}
      sectionTitle={t("sectionTitle")}
      status={<ViariaStatus net={net} />}
      header={header}
      body={body}
      inspector={inspector}
      bar={
        asset ? (
          <>
            <Button tone="pri" onClick={() => inspectorRef.current?.querySelector<HTMLElement>('[data-section="state"]')?.scrollIntoView({ block: "center", behavior: "smooth" })}>
              {t("editFile")}
            </Button>
            {onOpenPart && asset.state !== "removed" && (
              <Button onClick={() => onOpenPart(asset.id, openIssueForAsset(net, asset.id)?.id ?? null)}>{t("incident")}</Button>
            )}
          </>
        ) : segment && onAddAsset && assetsOnSegment(net, segment.id).length > 0 ? (
          <Button onClick={() => onAddAsset(segment.id)}>{t("add")}</Button>
        ) : undefined
      }
      inspectorLabel={t("inspector")}
      footer={
        <span className="flex flex-wrap items-center gap-x-5 gap-y-1" style={{ fontSize: 14, color: "var(--m)" }}>
          <span className="flex items-center gap-2"><i aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ background: "var(--ok)" }} />{t("legendOk")}</span>
          <span className="flex items-center gap-2"><i aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ background: "var(--bad)" }} />{t("legendBad")}</span>
          <span>{t("legendHint")}</span>
        </span>
      }
    />
  )
}
