import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

export type ChipLook = "filter" | "segmented"
export type ChipEdge = "first" | "last" | "middle"

interface ChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "aria-pressed"> {
  /** The toggle state. Always exposed as `aria-pressed`. */
  pressed: boolean
  /** `filter` is the search chip (inverts when on); `segmented` is the sort control (joined borders). */
  look?: ChipLook
  /** Only for `segmented`: which end of the group this chip is. */
  edge?: ChipEdge
  children: ReactNode
}

const OFF = "border-mtw-line-2 text-mtw-ink-2 hover:text-mtw-ink"
const ON: Record<ChipLook, string> = {
  filter: "border-mtw-ink bg-mtw-ink text-mtw-bg",
  segmented: "border-mtw-line-2 bg-mtw-select text-mtw-ink",
}
const SHAPE: Record<ChipEdge, string> = {
  first: "rounded-l-mtw",
  last: "-ml-px rounded-r-mtw",
  middle: "-ml-px",
}

/** A 36 px toggle chip (Twitch-Search and Twitch-Categories). No counts: the label is all it says. */
export function Chip({ pressed, look = "filter", edge, children, type = "button", ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cx(
        "inline-flex h-9 items-center justify-center whitespace-nowrap border px-3.5 font-mtw text-mtw-meta font-semibold transition-colors",
        look === "filter" ? "rounded-mtw" : edge ? SHAPE[edge] : "rounded-mtw",
        pressed ? ON[look] : OFF,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
