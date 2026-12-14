"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Vector3, type Object3D } from "three"
import { ModelViewer, type ModelViewerEntry, type ModelViewerStatus } from "@boffmedia/tools-pokemon/model-viewer"
import { staticAssetUrl } from "@/lib/assets"
import type { BidkeaAmbiente } from "../_hooks/apiTypes"
import { FOCUS } from "./classes"

/** Root-relative paths of an ambiente's baked scene and still (the build script writes them by slug). */
export const ambienteScenePath = (slug: string) => `/smartrotom/bidkea/scenes/${slug}.glb`
export const ambienteStillUrl = (slug: string) => staticAssetUrl(`/smartrotom/bidkea/scenes/${slug}.webp`)

export interface AmbienteSceneProps {
  ambiente: BidkeaAmbiente
  /** Row names by slug, for the tags' labels. */
  names: ReadonlyMap<string, string>
  /** Mount the live scene. False keeps the still: a piece panel open beside it owns the one WebGL context. */
  live: boolean
  /** The open piece: its tags are highlighted. */
  selected: string | null
  onPick: (slug: string) => void
  className?: string
}

const TAG =
  `absolute z-[2] inline-flex h-[26px] w-[26px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ` +
  `bg-bk-ink text-[13px] font-extrabold text-bk-paper shadow-[0_0_0_2px_var(--bk-paper)] hover:bg-bk-red hover:text-white ` +
  `aria-[current=true]:bg-bk-red aria-[current=true]:text-white ${FOCUS}`

/** Moves one tag: to a fraction of the box ("%", live camera) or to pixels on the contained still. */
function placeTag(el: HTMLButtonElement | null | undefined, at: [number, number] | null, unit: "%" | "px", w = 1, h = 1, x0 = 0, y0 = 0) {
  if (!el) return
  el.style.visibility = at ? "" : "hidden"
  if (!at) return
  el.style.left = unit === "%" ? `${at[0] * 100}%` : `${x0 + at[0] * w}px`
  el.style.top = unit === "%" ? `${at[1] * 100}%` : `${y0 + at[1] * h}px`
}

/**
 * The ambiente's room. The baked still shows first with its numbered tags; the scene GLB loads only
 * here (never from the list or the catalogue), through the one ModelViewer, and cross-fades in once
 * rendered; drag orbits it and the tags follow their pieces. Loading, failure and no WebGL keep the
 * still with RF-13's copy, and the list beside keeps working. Unmounting disposes the context (RF-53,
 * RF-58).
 */
export function AmbienteScene({ ambiente, names, live, selected, onPick, className = "" }: AmbienteSceneProps) {
  const t = useTranslations("bidkea.ambientes.scene")
  const tTag = useTranslations("bidkea.ambientes.detail")
  const tStage = useTranslations("bidkea.stage")
  const box = useRef<HTMLDivElement>(null)
  const tagRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [status, setStatus] = useState<ModelViewerStatus>("loading")
  const [unsupported, setUnsupported] = useState(false)
  const { tags, bounds, still } = ambiente

  const failed = unsupported || status === "error"
  const ready = live && !failed && status === "ready"
  const readyRef = useRef(ready)
  readyRef.current = ready
  /** The last positions the live camera projected, as fractions of the canvas (null = behind it). */
  const projected = useRef<([number, number] | null)[]>([])

  // The still is drawn object-contain: put each tag on its point of the picture.
  const placeOnStill = useCallback(() => {
    const el = box.current
    if (!el || readyRef.current) return
    const scale = Math.min(el.clientWidth / still.width, el.clientHeight / still.height)
    const w = still.width * scale
    const h = still.height * scale
    tags.forEach((tag, i) => placeTag(tagRefs.current[i], tag.still, "px", w, h, (el.clientWidth - w) / 2, (el.clientHeight - h) / 2))
  }, [tags, still])

  useLayoutEffect(() => {
    if (ready) tags.forEach((_, i) => placeTag(tagRefs.current[i], projected.current[i] ?? null, "%"))
    else placeOnStill()
  }, [ready, tags, placeOnStill])

  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver !== "function") return
    const observer = new ResizeObserver(placeOnStill)
    observer.observe(el)
    return () => observer.disconnect()
  }, [placeOnStill])

  // Leaving the live view (a panel opened) starts the next mount from scratch.
  useEffect(() => {
    if (!live) setStatus("loading")
  }, [live])

  const entry = useMemo<ModelViewerEntry>(() => {
    const center = [0, 1, 2].map((k) => (bounds.min[k] + bounds.max[k]) / 2) as [number, number, number]
    const radius = Math.hypot(...[0, 1, 2].map((k) => bounds.max[k] - bounds.min[k])) / 2
    return {
      parts: [{ glb: ambienteScenePath(ambiente.slug), tex: null, opacity: 1, yaw: 0 }],
      bounds: { min: bounds.min, max: bounds.max, center, radius },
      clips: [],
    }
  }, [ambiente.slug, bounds])

  // An invisible probe rides along with the scene: every frame the viewer draws, it projects each
  // tag's point with that frame's camera, so the tags follow a drag without a second render loop.
  const decorate = useMemo(
    () => (parent: Object3D) => {
      const geometry = new BufferGeometry()
      geometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(9), 3))
      const material = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })
      const probe = new Mesh(geometry, material)
      probe.frustumCulled = false
      const point = new Vector3()
      probe.onBeforeRender = (_renderer, _scene, camera) => {
        tags.forEach((tag, i) => {
          point.fromArray(tag.at)
          parent.localToWorld(point).project(camera)
          const at: [number, number] | null = Math.abs(point.z) <= 1 ? [(point.x + 1) / 2, (1 - point.y) / 2] : null
          projected.current[i] = at
          if (readyRef.current) placeTag(tagRefs.current[i], at, "%")
        })
      }
      parent.add(probe)
      return () => {
        parent.remove(probe)
        geometry.dispose()
        material.dispose()
      }
    },
    [tags],
  )

  return (
    <div
      ref={box}
      role="group"
      aria-label={t("label")}
      className={`relative select-none overflow-hidden border border-bk-line bg-bk-paper ${ready ? "cursor-grab active:cursor-grabbing" : ""} ${className}`}
    >
      <img
        src={ambienteStillUrl(ambiente.slug)}
        alt={t("stillAlt", { name: ambiente.name })}
        draggable={false}
        className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 motion-reduce:transition-none ${ready ? "opacity-0" : "opacity-100"}`}
      />
      {live && !unsupported ? (
        <div
          className={`absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none [&>div]:!min-h-0 ${ready ? "opacity-100" : "opacity-0"}`}
        >
          <ModelViewer
            entry={entry}
            assetUrl={staticAssetUrl}
            label={t("alt", { name: ambiente.name })}
            loading={tStage("loading")}
            error={tStage("unavailable")}
            showStatus={false}
            decorate={decorate}
            onStatusChange={setStatus}
            onUnsupported={() => setUnsupported(true)}
          />
        </div>
      ) : null}

      {tags.map((tag, i) => {
        const name = names.get(tag.slug) ?? tag.slug
        return (
          <button
            key={`${tag.slug}-${i}`}
            ref={(el) => {
              tagRefs.current[i] = el
            }}
            type="button"
            className={TAG}
            style={{ visibility: "hidden" }}
            aria-current={tag.slug === selected ? "true" : undefined}
            aria-label={tTag("tag", { n: tag.n, name })}
            onClick={() => onPick(tag.slug)}
          >
            {tag.n}
          </button>
        )
      })}

      {live && !ready ? (
        <span
          role="status"
          className="absolute left-2 top-2 z-[3] inline-flex w-fit max-w-[calc(100%-1rem)] items-center gap-1.5 border border-bk-line bg-bk-paper px-2 py-1 text-xs font-semibold"
        >
          {failed ? (
            tStage("unavailable")
          ) : (
            <>
              <span aria-hidden="true" className="h-4 w-4 animate-bk-rot rounded-full border-2 border-current border-r-transparent" />
              {tStage("loading")}
            </>
          )}
        </span>
      ) : null}
    </div>
  )
}
