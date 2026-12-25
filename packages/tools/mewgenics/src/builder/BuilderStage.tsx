"use client"

import React from "react"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { MewIconButton, MewSeg } from "../mew-kit"
import { MewCat } from "../cat"
import type { BuilderState } from "./builder-state"

/** Behind the cat: the spotlight and checkerboard, plain paper, or a flat grid
 *  for checking a silhouette. The canvas itself stays transparent. */
type StageBg = "night" | "paper" | "grid"
const BACKDROPS: StageBg[] = ["night", "paper", "grid"]

const ZOOM_MIN = 0.55
const ZOOM_MAX = 2
const ZOOM_STEP = 0.15

/**
 * The cat on its stage.
 *
 * The size is MEASURED from the stage rather than fixed. It is rounded to 16px
 * steps on purpose: MewCat recomposites (fetch → draw → per-pixel palette pass)
 * on every size change, so an unrounded resize observer would recomposite
 * dozens of times per drag.
 */
export function BuilderStage({ state, canvasRef, onPoseChange, busy }: {
  state: BuilderState
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  onPoseChange: (poseType: "eyes" | "mouth", value: string) => void
  busy?: boolean
}) {
  const t = useToolT(MEWGENICS_NS)
  const boxRef = React.useRef<HTMLDivElement>(null)
  const [fit, setFit] = React.useState(256)
  const [zoom, setZoom] = React.useState(1)
  const [bg, setBg] = React.useState<StageBg>("night")

  React.useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => {
      const rounded = Math.round(Math.max(192, Math.min(760, el.clientWidth * 0.86)) / 16) * 16
      setFit((prev) => (prev === rounded ? prev : rounded))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const size = Math.round((fit * zoom) / 16) * 16
  const pose = <T extends string>(kind: "eyes" | "mouth", label: string, options: readonly T[], value: T) => (
    <div className="mp-row">
      <span className="mp-cap">{label}</span>
      <div className="mp-segs" role="group" aria-label={label}>
        {options.map((o) => <MewSeg key={o} small on={value === o} onClick={() => onPoseChange(kind, o)}>{t(`builder.pose.${kind}.${o}`)}</MewSeg>)}
      </div>
    </div>
  )

  return (
    <>
      <div ref={boxRef} className={`mp-stage mp-stage-${bg}`}>
        {bg === "night" && <><span className="mp-cone" aria-hidden /><span className="mp-floor" aria-hidden /></>}
        <div className="mp-stage-cat">
          <MewCat ref={canvasRef} parts={state.parts} palette={state.palette} pose={state.pose} equipment={state.equipment} size={size} background="transparent" tightFit bare />
        </div>
        {busy && <span className="mp-bdg mp-stage-busy" role="status">{t("builder.loadingParts")}</span>}
      </div>
      <div className="mp-spread">
        <div className="mp-row" role="group" aria-label={t("builder.stageBg")}>
          {BACKDROPS.map((key) => (
            <button key={key} type="button" className={bg === key ? `mp-swatch mp-back-${key} mp-on` : `mp-swatch mp-back-${key}`} aria-pressed={bg === key} title={t(`builder.stageBgOption.${key}`)} aria-label={t(`builder.stageBgOption.${key}`)} onClick={() => setBg(key)} />
          ))}
        </div>
        <span className="mp-row mp-zoom">
          <MewIconButton tone="paper" icon="minus" label={t("builder.zoomOut")} disabled={zoom <= ZOOM_MIN + 0.001} onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))} />
          <button type="button" className="mp-lnk mp-flush" title={t("builder.zoomFit")} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
          <MewIconButton tone="paper" icon="plus" label={t("builder.zoomIn")} disabled={zoom >= ZOOM_MAX - 0.001} onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))} />
        </span>
      </div>
      {pose("eyes", t("builder.poseEyesLabel"), ["open", "closed"] as const, state.pose.eyes ?? "open")}
      {pose("mouth", t("builder.poseMouthLabel"), ["normal", "open", "smile"] as const, state.pose.mouth ?? "normal")}
    </>
  )
}
