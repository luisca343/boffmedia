import * as React from "react"
import { cn } from "@/lib/utils"
import type { FleetState } from "../../_types/fleet"

/** Each tone has its own mark as well as its colour: a full dot, a ring, a square. */
const TONE: Record<FleetState, "ok" | "care" | "stop" | "calm"> = {
  driving: "ok",
  live: "ok",
  borrowed: "ok",
  lastSeen: "care",
  leaving: "care",
  stored: "calm",
  review: "stop",
  lost: "stop",
}

/** Where the vehicle is, in words. The mark only repeats it. */
export function GjStatus({ state, children, className }: { state: FleetState; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("gj-status", className)} data-tone={TONE[state]}>
      <i aria-hidden />
      {children}
    </span>
  )
}
