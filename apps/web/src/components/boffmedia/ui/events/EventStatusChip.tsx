import * as React from "react"
import { Badge } from "@boffmedia/ui"
import type { EventStatus } from "./events-util"
import { EVENT_STATUS, statusBadge, type StatusKey } from "./status-map"

/**
 * The one status badge for events AND tournaments, drawn by `Badge` from the
 * platform status map (`status-map.ts`). Text first: the tone only reinforces the
 * label, and the pulsing dot is reserved for what is happening right now.
 *
 * - `live`      happening now (accent fill + pulse)
 * - `open`      you can act on it now (registration open)
 * - `soon`      scheduled, nothing to do yet
 * - `playing`   in progress (a match, a round)
 * - `finished`  over
 * - `cancelled` cancelled / withdrawn
 * - `tag`       category emphasis
 */
export type { StatusKey }

export interface StatusChipProps {
  tone: StatusKey
  label: string
  /** `sm` is kept for call sites and renders `md` (sm was 9px text, below the caption floor). */
  size?: "sm" | "md" | "lg"
  className?: string
}

export function StatusChip({ tone, label, size, className }: StatusChipProps) {
  return (
    <Badge {...statusBadge(tone)} size={size === "lg" ? "lg" : "md"} className={className}>
      {label}
    </Badge>
  )
}

export { EVENT_STATUS }

export interface EventStatusChipProps {
  status: EventStatus
  label: string
  size?: "sm" | "md" | "lg"
  className?: string
}

export function EventStatusChip({ status, label, size, className }: EventStatusChipProps) {
  return <StatusChip tone={EVENT_STATUS[status]} label={label} size={size} className={className} />
}
