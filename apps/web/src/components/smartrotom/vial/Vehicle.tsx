import * as React from "react"
import { cn } from "@/lib/utils"
import { findModel, type VehicleView } from "./models"

/** Side pictures are 90 px per metre. A neutral car of 5 m stands in for a model without art. */
const NEUTRAL = { hero: { width: 1280, height: 640 }, side: { width: 520, height: 170 } }

/**
 * A vehicle standing on the floor of whatever is behind it: the picture and its contact shadow, nothing else.
 * `scale` draws it at that share of its real picture size, so several side views keep their true proportions; without
 * it the vehicle fills the width it is given. `alt` is empty when the name is already printed beside it.
 */
export function Vehicle({
  model,
  view = "hero",
  alt = "",
  scale,
  reflection = false,
  className,
}: {
  model: string
  view?: VehicleView
  alt?: string
  /** A share of the real size, or a function that picks it from the size of the picture. */
  scale?: number | ((width: number, height: number) => number)
  reflection?: boolean
  className?: string
}) {
  const known = findModel(model)
  const art = known?.[view]
  const size = art ?? NEUTRAL[view]
  const share = typeof scale === "function" ? scale(size.width, size.height) : scale
  const picture = (extra: { className?: string; alt: string }) =>
    // The art is a transparent picture already at its drawing size: next/image would only add a wrapper to fight.
    art ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={art.src} draggable={false} {...extra} />
    ) : (
      <svg viewBox="0 0 520 170" role={extra.alt ? "img" : undefined} aria-label={extra.alt || undefined} aria-hidden={extra.alt ? undefined : true} className={extra.className}>
        <path fill="#6C777B" d="M8 128V96l22-14 78-12 58-42q8-6 18-6h118q12 0 22 8l54 42 96 14q30 5 34 30v12z" />
        <path fill="#AEB8BA" d="M134 70l40-31q6-4 12-4h42v35zM242 35h54q8 0 14 5l38 30H242z" />
        <g fill="#22282B" stroke="#8D989C" strokeWidth="9">
          <circle cx="112" cy="130" r="33" />
          <circle cx="408" cy="130" r="33" />
        </g>
      </svg>
    )
  return (
    <span
      className={cn("vl-vehicle", className)}
      data-view={view}
      data-model={known?.id ?? "unknown"}
      style={{ aspectRatio: `${size.width} / ${size.height}`, width: share ? Math.round(size.width * share) : undefined }}
    >
      <i aria-hidden className="vl-vehicle-shadow" />
      {reflection ? picture({ className: "vl-vehicle-reflection", alt: "" }) : null}
      {picture({ alt })}
    </span>
  )
}
