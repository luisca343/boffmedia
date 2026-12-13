"use client"

import { useMemo } from "react"
import { usePcUi } from "../_stores/pcUiStore"
import type { Mon, SlotLoc } from "../_types/pc.types"
import { boxTheme } from "../_utils/boxMeta"
import { WALLPAPER_CLASS, wallpaperPatternStyle } from "../_utils/boxThemes"
import { TOTAL_BOXES } from "../_utils/constants"
import { BoxGrid, type GridCell } from "./BoxGrid"
import { BoxHeader } from "./BoxHeader"

export interface BoxPanelProps {
  box: number
  contents: (Mon | null)[]
  secondary?: boolean
  /** The big-screen neighbour (active + 1): its arrows page the active box. */
  follow?: boolean
  /** The box is still being read: draws skeleton slots. */
  loading?: boolean
  dimmed?: ReadonlySet<string>
  onHover?: (mon: Mon | null, el: HTMLElement | null) => void
  onMove?: (from: SlotLoc, to: SlotLoc) => void
}

/**
 * The stage: one box, on its wallpaper. The grid fits the frame (`fit` is a size
 * container) rather than stretching, so a box keeps its 6 × 5 proportions at any
 * window size.
 */
export function BoxPanel({
  box,
  contents,
  secondary = false,
  follow = false,
  loading = false,
  dimmed,
  onHover,
  onMove,
}: BoxPanelProps) {
  const boxMeta = usePcUi((s) => s.boxMeta)
  const setActiveBox = usePcUi((s) => s.setActiveBox)
  const setSecondaryBox = usePcUi((s) => s.setSecondaryBox)
  const dualMode = usePcUi((s) => s.dualMode)
  const toggleDual = usePcUi((s) => s.toggleDual)
  const theme = boxTheme(boxMeta, box)

  const go = (delta: number) => {
    // The follower sits at active + 1, so paging it pages the active box.
    const next = (box + delta + TOTAL_BOXES) % TOTAL_BOXES
    if (follow) setActiveBox((next - 1 + TOTAL_BOXES) % TOTAL_BOXES)
    else if (secondary) setSecondaryBox(next)
    else setActiveBox(next)
  }

  const closeSecondary = () => {
    if (dualMode) toggleDual()
    setSecondaryBox(null)
  }

  const cells: GridCell[] = useMemo(
    () => contents.map((mon, index) => ({ mon, loc: { kind: "box", box, index } })),
    [contents, box],
  )

  return (
    <section className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-[1rem] border border-pc-line-strong">
      {/* The gradient and the pattern are two layers: the pattern is inline data and
          must never be put on the gradient layer, which it would erase. */}
      <span aria-hidden className={`pc-wp ${WALLPAPER_CLASS[theme]}`} />
      <span aria-hidden className="pointer-events-none absolute inset-0" style={wallpaperPatternStyle(theme, "panel")} />

      <div className="relative z-[1] flex h-full min-h-0 flex-col">
        <BoxHeader
          box={box}
          contents={contents}
          secondary={secondary}
          loading={loading}
          onPrev={() => go(-1)}
          onNext={() => go(1)}
          onClose={secondary ? closeSecondary : undefined}
        />

        <div className="grid min-h-0 flex-1 place-items-center px-3.5 pb-3.5 pt-1 pcq-999:pcig:px-2 pcq-999:pcig:pb-2 pcq-999:pcig:pt-0.5 [container-type:size] pcw-1800:mx-auto pcw-1800:w-full pcw-1800:max-w-[42rem] pcw-2300:max-w-[46rem]">
          <BoxGrid cells={cells} dimmed={dimmed} pending={loading} onHover={onHover} onMove={onMove} />
        </div>
      </div>
    </section>
  )
}
