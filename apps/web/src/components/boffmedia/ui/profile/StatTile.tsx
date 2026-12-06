import * as React from "react"
import { StatChip } from "@boffmedia/ui"
import type { StatTileData } from "./profile-data"

export type StatTileProps = StatTileData & { className?: string }

/**
 * A headline number tile: a thin wrapper over `StatChip size="lg"`. The tone
 * follows the delta (`ok` for a gain, accent otherwise). `icon` stays in the
 * data type but is not drawn: StatChip shows glyphs at `sm` only.
 */
export function StatTile({ value, em, label, delta, deltaTone, className }: StatTileProps) {
  return (
    <StatChip
      size="lg"
      tone={deltaTone === "ok" ? "ok" : "accent"}
      value={
        <>
          {value}
          {em && <em>{em}</em>}
        </>
      }
      label={label}
      delta={delta}
      className={className}
    />
  )
}
