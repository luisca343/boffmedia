import * as React from "react"
import { cn } from "@/lib/utils"
import type { EventStatus } from "./events-util"

/**
 * The one status badge for events AND tournaments. Text first — the tone only
 * reinforces the label, it never carries the meaning on its own — and the
 * pulsing dot is reserved for states that are happening right now.
 *
 * - `live`  — happening now (accent fill + pulse)
 * - `open`  — you can act on it now (registration open)
 * - `soon`  — scheduled, nothing to do yet
 * - `done`  — finished
 * - `off`   — cancelled / withdrawn
 */
export type StatusTone = "live" | "open" | "soon" | "done" | "off"

// --cut-line repeats each tone's border colour: `.cut-edge-slant` paints the two
// slants the clip removes, and it cannot read a `border-*` utility.
const TONE: Record<StatusTone, string> = {
  live: "border-accent [--cut-line:var(--accent)] bg-accent text-accent-ink",
  open: "border-ok [--cut-line:var(--ok)] bg-ok-soft text-ok",
  soon: "border-transparent [--cut-line:transparent] bg-signal-soft text-signal",
  done: "border-line [--cut-line:var(--line)] bg-panel-2 text-txt-dim",
  off: "border-bad [--cut-line:var(--bad)] bg-bad-soft text-bad",
}

export interface StatusChipProps {
  tone: StatusTone
  label: string
  lg?: boolean
  /** Inline in a meta line. */
  sm?: boolean
  className?: string
}

export function StatusChip({ tone, label, lg, sm, className }: StatusChipProps) {
  return (
    <span
      className={cn(
        "inline-flex flex-none items-center gap-[0.4375rem] whitespace-nowrap border border-solid font-mono font-bold uppercase tracking-caps-wide",
        "cut cut-edge-slant [--cut:4px]",
        lg ? "px-[0.8125rem] py-2 text-11/none" : sm ? "gap-1.5 px-1.5 py-1 text-9/none" : "px-2.5 py-1.5 text-10/none",
        TONE[tone],
        className,
      )}
    >
      {tone === "live" && (
        <i
          aria-hidden
          className="h-[0.4375rem] w-[0.4375rem] rounded-full bg-accent-ink motion-safe:animate-[bm-pulse_1.3s_steps(2)_infinite]"
        />
      )}
      {label}
    </span>
  )
}

const EVENT_TONE: Record<EventStatus, StatusTone> = {
  active: "live",
  upcoming: "soon",
  completed: "done",
}

export interface EventStatusChipProps {
  status: EventStatus
  label: string
  lg?: boolean
  sm?: boolean
  className?: string
}

export function EventStatusChip({ status, label, lg, sm, className }: EventStatusChipProps) {
  return <StatusChip tone={EVENT_TONE[status]} label={label} lg={lg} sm={sm} className={className} />
}
