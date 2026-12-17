import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * The GPS frame (design 81): the plan fills the area behind; the floating panel sits at the left,
 * the route bar at the bottom right, the compass at the top right. At 1440 x 762 the panel is 374 px
 * wide with 24 px margins and the bar starts 52 px right of it. Below 760 px the list and the map
 * take turns (`view`), the bar spans the width and the toggle sits on top. Presentational: the
 * workspace and the catalogue mount the same layout.
 */
export function GpsBoard({
  areaRef,
  narrow,
  view,
  map,
  panel,
  notices,
  summary,
  compass,
  toggle,
}: {
  areaRef?: React.RefObject<HTMLDivElement | null>
  narrow: boolean
  view: "list" | "map"
  map: React.ReactNode
  panel: React.ReactNode
  notices?: React.ReactNode
  summary?: React.ReactNode
  compass: React.ReactNode
  toggle?: React.ReactNode
}) {
  return (
    <div ref={areaRef} className="relative min-h-0 flex-1 overflow-hidden bg-[#F3EEDA]">
      <div className={cn("absolute inset-0", narrow && view === "list" && "hidden")}>{map}</div>

      <div
        className={cn(
          "absolute z-10 flex flex-col gap-3",
          narrow ? "inset-x-4 top-4 bottom-4" : "bottom-6 left-6 top-6 w-[374px]",
          narrow && view === "map" && "hidden",
        )}
      >
        {notices}
        {panel}
      </div>

      <div className={cn("absolute z-10", narrow ? "right-4 top-4" : "right-6 top-6")}>{compass}</div>

      {toggle ? <div className="absolute right-4 top-20 z-10 md:hidden">{toggle}</div> : null}

      {summary ? (
        <div
          className={cn(
            "absolute z-10",
            narrow ? "inset-x-4 bottom-4" : "bottom-6 left-[450px] right-[112px]",
            narrow && view === "list" && "hidden",
          )}
        >
          {summary}
        </div>
      ) : null}
    </div>
  )
}
