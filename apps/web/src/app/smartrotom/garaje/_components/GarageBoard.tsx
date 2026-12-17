import * as React from "react"

/**
 * The Garaje frame (design 81). At 1440 x 762 the top area is 555 px (scene two thirds, navy sheet
 * one third) and the rail takes the 207 px below: grid rows of 555fr:207fr keep that split at any
 * height. The rows start at zero, not at their content, so a tall sheet is clipped inside its own
 * area instead of pushing the scene over the rail title (seen in the pass 86 captures). Under
 * 760 px the three stack and the page scrolls. Presentational, so the screen and the
 * catalogue mount the same layout.
 */
export function GarageBoard({
  workshop,
  sheet,
  notices,
  rail,
}: {
  workshop: React.ReactNode
  sheet: React.ReactNode
  notices?: React.ReactNode
  rail: React.ReactNode
}) {
  return (
    <div className="grid min-h-0 flex-1 grid-rows-[minmax(300px,555fr)_minmax(200px,207fr)] overflow-y-auto max-[759px]:grid-rows-[auto_auto]">
      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(340px,480px)] grid-rows-[minmax(0,1fr)] max-[759px]:grid-cols-[minmax(0,1fr)] max-[759px]:grid-rows-[auto_auto]">
        <div className="relative min-h-0 min-w-0 overflow-hidden max-[759px]:h-[300px]">{workshop}</div>
        <div className="flex min-h-0 min-w-0 flex-col">{sheet}</div>
      </div>
      <div
        className="flex min-h-0 flex-col gap-3 bg-gj-paper px-9 pb-4 pt-5 text-gj-ink max-[759px]:flex-none max-[759px]:px-4"
        style={{ backgroundImage: "radial-gradient(rgb(var(--gj-ink) / 0.07) 1px, transparent 1px)", backgroundSize: "6px 6px" }}
      >
        {notices ? <div className="flex flex-col gap-2">{notices}</div> : null}
        {rail}
      </div>
    </div>
  )
}
