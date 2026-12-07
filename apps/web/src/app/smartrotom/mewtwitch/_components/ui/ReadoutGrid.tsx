import type { ReactNode } from "react"
import { Caps } from "./Caps"
import { cx } from "./cx"

export interface Readout {
  label: string
  value: ReactNode
  /** Numbers read as mono readouts; words as the 16 px tile text. */
  kind: "number" | "text"
}

/**
 * Tiles on 1 px gaps: a Caps label over the value. Used only on the channel
 * page (AM-02): the live room has no readout tiles.
 */
export function ReadoutGrid({ items, className }: { items: Readout[]; className?: string }) {
  return (
    <dl
      className={cx(
        "m-0 grid gap-px border border-mtw-line bg-mtw-line [grid-template-columns:repeat(auto-fit,minmax(min(160px,100%),1fr))]",
        className,
      )}
    >
      {items.map((it) => (
        <div key={it.label} className="flex flex-col gap-2.5 bg-mtw-surface p-4">
          <dt>
            <Caps>{it.label}</Caps>
          </dt>
          <dd
            className={cx(
              "m-0 text-mtw-ink",
              it.kind === "number" ? "font-mtw-mono text-mtw-readout" : "font-mtw text-mtw-tile",
            )}
          >
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
