"use client"

import * as React from "react"
import { useMewDatasetVersion } from "../dataset-version"
import { mewCatSvgUrl } from "./data-loader"

/** Body part (as the data names it) → the clip that draws it. */
const PART_CLIP: Record<string, string> = {
  body: "catbody", head: "cathead", ears: "catear", eyes: "cateye", eyebrows: "cateyebrow",
  mouth: "catmouth", tail: "cattail", legs: "catleg", arms: "catleg", texture: "cattexture",
}
export const mewPartClip = (part?: unknown): string | undefined => (typeof part === "string" ? PART_CLIP[part] : undefined)

const PROBE = 96

/**
 * One cat part, cropped to its ink.
 *
 * Every frame of a clip is exported on that clip's shared canvas, so a tail or
 * an ear drawn straight into a thumbnail is a speck in an empty square. There
 * is no per-frame ink box in the data; this reads one off the pixels.
 */
export function MewPartArt({ clip, frame, onMissing }: { clip: string; frame: number; onMissing?: () => void }) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  // The url carries the publish stamp: hold it until the stamp is settled.
  const settled = useMewDatasetVersion() !== null

  React.useEffect(() => {
    if (!settled) return
    let alive = true
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      const canvas = ref.current
      const ctx = canvas?.getContext("2d")
      const probe = document.createElement("canvas")
      probe.width = probe.height = PROBE
      const pctx = probe.getContext("2d", { willReadFrequently: true })
      if (!alive || !canvas || !ctx || !pctx) return
      const w = img.naturalWidth || PROBE
      const h = img.naturalHeight || PROBE
      const k = PROBE / Math.max(w, h)
      pctx.drawImage(img, 0, 0, w * k, h * k)
      const px = pctx.getImageData(0, 0, PROBE, PROBE).data
      let x0 = PROBE, y0 = PROBE, x1 = -1, y1 = -1
      for (let i = 3, n = 0; i < px.length; i += 4, n++) {
        if (px[i] < 12) continue
        const x = n % PROBE
        const y = (n - x) / PROBE
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      // Some frames are empty on purpose: "no ears" is a pair of ears.
      if (x1 < 0) return onMissing?.()
      const sx = Math.max(0, (x0 - 1) / k)
      const sy = Math.max(0, (y0 - 1) / k)
      const sw = Math.min(w - sx, (x1 - x0 + 3) / k)
      const sh = Math.min(h - sy, (y1 - y0 + 3) / k)
      const fit = Math.min(canvas.width / sw, canvas.height / sh)
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(img, sx, sy, sw, sh, (canvas.width - sw * fit) / 2, (canvas.height - sh * fit) / 2, sw * fit, sh * fit)
    }
    img.onerror = () => { if (alive) onMissing?.() }
    img.src = mewCatSvgUrl(clip, frame)
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip, frame, settled])

  return <canvas ref={ref} width={160} height={160} className="mp-art" aria-hidden />
}
