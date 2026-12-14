"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { ModelViewer, useReducedMotion, type ModelViewerEntry, type ModelViewerStatus } from "@boffmedia/tools-pokemon/model-viewer"
import { staticAssetUrl } from "@/lib/assets"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { BkIcon } from "./BkIcon"
import { stageDecor } from "./escala"

/** Degrees one press of «Girar a la izquierda / derecha» turns the piece. */
export const TURN_STEP = 30

/** Root-relative paths of a piece's assets (the build script writes them by slug). */
export const pieceModelPath = (slug: string) => `/smartrotom/bidkea/models/${slug}.glb`
export const pieceStillUrl = (slug: string) => staticAssetUrl(`/smartrotom/bidkea/stills/${slug}.webp`)

/** What the stage shows: shared by the panel and «Ver en grande», so the view survives the move. */
export interface StageController {
  yaw: number
  spin: boolean
  escala: boolean
  turn: (direction: -1 | 1) => void
  toggleSpin: () => void
  toggleEscala: () => void
}

/**
 * The stage's state, owned by whoever mounts the stage (the piece panel) and handed to both the
 * panel's stage and «Ver en grande»: one view, one WebGL context at a time. «Girar solo» starts off
 * and never turns itself on, so prefers-reduced-motion is honoured; if the setting flips on while it
 * is running, it stops.
 */
export function useStageController(): StageController {
  const reduced = useReducedMotion()
  const [yaw, setYaw] = useState(0)
  const [spin, setSpin] = useState(false)
  const [escala, setEscala] = useState(false)
  useEffect(() => {
    if (reduced) setSpin(false)
  }, [reduced])
  const turn = useCallback((direction: -1 | 1) => {
    setYaw((current) => current + direction * TURN_STEP)
    setSpin(false)
  }, [])
  const toggleSpin = useCallback(() => setSpin((current) => !current), [])
  const toggleEscala = useCallback(() => setEscala((current) => !current), [])
  return useMemo(
    () => ({ yaw, spin, escala, turn, toggleSpin, toggleEscala }),
    [yaw, spin, escala, turn, toggleSpin, toggleEscala],
  )
}

export interface Stage3DProps {
  slug: string
  /** Shown as the viewer's text alternative and the still's name. */
  name: string
  /** Footprint and height in blocks, from the catalogue. */
  size: { w: number; h: number; d: number }
  controller: StageController
  /** «Ver en grande». Omitted inside the large view itself, which has nothing bigger to open. */
  onOpenBig?: () => void
  /** Height classes of the stage box. The large view passes `h-full`; the panel its own heights. */
  className?: string
  /** The large view's bigger buttons (labelled, 40 px). */
  large?: boolean
}

const FOCUS = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-bk-ink"
const ICON_BTN = `inline-flex flex-none items-center justify-center rounded-[3px] bg-bk-paper hover:bg-bk-board disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`
const TEXT_BTN =
  `inline-flex flex-none items-center justify-center whitespace-nowrap rounded-[3px] border-2 border-bk-ink bg-bk-paper font-bold ` +
  `text-bk-ink hover:bg-bk-board aria-pressed:bg-bk-ink aria-pressed:text-bk-paper disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS}`

/**
 * The live piece: the pre-rendered still shows at once, the GLB loads on mount and cross-fades in
 * when it has rendered. Drag turns it; the controls below step it by 30 degrees, auto-turn it, put a
 * player beside it (Escala) or open it large. While loading, or when WebGL is unavailable, the still
 * stays and every control is disabled. Mount it keyed by slug: one stage, one WebGL context, disposed
 * on unmount.
 */
export function Stage3D({ slug, name, size, controller, onOpenBig, className = "h-[250px]", large = false }: Stage3DProps) {
  const t = useTranslations("bidkea.stage")
  const mode = useRotomMode()
  const box = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<ModelViewerStatus>("loading")
  const [unsupported, setUnsupported] = useState(false)
  const [lineColor, setLineColor] = useState("#C6B38F")
  const { w, h, d } = size

  // The floor lines follow the theme: read the token from the scope the stage sits in.
  useEffect(() => {
    if (!box.current) return
    const value = getComputedStyle(box.current).getPropertyValue("--bk-line").trim()
    if (value) setLineColor(value)
  }, [mode])

  const entry = useMemo<ModelViewerEntry>(
    () => ({
      parts: [{ glb: pieceModelPath(slug), tex: null, opacity: 1, yaw: 0 }],
      bounds: {
        min: [-w / 2, 0, -d / 2],
        max: [w / 2, h, d / 2],
        center: [0, h / 2, 0],
        radius: Math.hypot(w, h, d) / 2,
      },
      clips: [],
    }),
    [slug, w, h, d],
  )
  const decorate = useMemo(() => stageDecor({ w, d, escala: controller.escala, lineColor }), [w, d, controller.escala, lineColor])

  const failed = unsupported || status === "error"
  const ready = !failed && status === "ready"
  const off = !ready

  const control = large ? "h-10 px-3 text-sm" : "h-8 px-2.5 text-[13px]"
  const icon = large ? "h-10 w-10" : "h-8 w-8"

  return (
    <div
      ref={box}
      className={`relative touch-none select-none overflow-hidden border border-bk-line bg-bk-bg ${ready ? "cursor-grab active:cursor-grabbing" : ""} ${className}`}
    >
      {/* The still: first on screen, fades out once the model has rendered. */}
      <img
        src={pieceStillUrl(slug)}
        alt={t("alt", { name })}
        draggable={false}
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 motion-reduce:transition-none ${ready ? "opacity-0" : "opacity-100"}`}
      />
      {!unsupported && (
        <div
          className={`absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none [&>div]:!min-h-0 ${ready ? "opacity-100" : "opacity-0"}`}
        >
          <ModelViewer
            entry={entry}
            assetUrl={staticAssetUrl}
            label={t("alt", { name })}
            loading={t("loading")}
            error={t("unavailable")}
            showStatus={false}
            autoRotate={controller.spin && !failed}
            yawDeg={controller.yaw}
            decorate={decorate}
            onStatusChange={setStatus}
            onUnsupported={() => setUnsupported(true)}
          />
        </div>
      )}

      {!ready && (
        <span
          role="status"
          className="absolute left-2 top-2 z-[2] inline-flex w-fit max-w-[calc(100%-1rem)] items-center gap-1.5 border border-bk-line bg-bk-paper px-2 py-1 text-xs font-semibold"
        >
          {failed ? (
            t("unavailable")
          ) : (
            <>
              <span aria-hidden="true" className="h-4 w-4 animate-bk-rot rounded-full border-2 border-current border-r-transparent" />
              {t("loading")}
            </>
          )}
        </span>
      )}

      <div className="absolute inset-x-2 bottom-2 z-[2] flex items-center gap-1.5">
        <button type="button" className={`${ICON_BTN} ${icon}`} onClick={() => controller.turn(-1)} disabled={off} aria-label={t("rotateLeft")}>
          <BkIcon name="left" />
        </button>
        <button type="button" className={`${ICON_BTN} ${icon}`} onClick={() => controller.turn(1)} disabled={off} aria-label={t("rotateRight")}>
          <BkIcon name="right" />
        </button>
        <button type="button" className={`${TEXT_BTN} ${control}`} aria-pressed={controller.spin} onClick={controller.toggleSpin} disabled={off}>
          {t("spin")}
        </button>
        <button type="button" className={`${TEXT_BTN} ${control}`} aria-pressed={controller.escala} onClick={controller.toggleEscala} disabled={off}>
          {t("scale")}
        </button>
        <span className="flex-1" />
        {onOpenBig && (
          <button type="button" className={`${ICON_BTN} ${icon}`} onClick={onOpenBig} disabled={off} aria-label={t("big")}>
            <BkIcon name="expand" />
          </button>
        )}
      </div>
    </div>
  )
}
