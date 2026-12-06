import * as React from "react"
import { cn } from "../cn"
import { CAPTION_11 } from "../primitives/caption"
import { LeadBar } from "../primitives/marks"
import { TONE_STYLE, type Tone } from "../primitives/tone"

export type ServerStatusState = "online" | "offline" | "unknown"

export interface ServerStatusProps {
  status?: ServerStatusState
  /** Left segment — e.g. "Online · 24/60" or "Servidor offline". Host owns the copy. */
  label: React.ReactNode
  /** Right-aligned address, shown in its natural case — e.g. "play.boff.gg". */
  address?: React.ReactNode
  className?: string
}

// The online/offline strip that fills `PackCard.serverStatus`. Sharp box with a
// LeadBar in the status tone (ok / bad), a status dot, the count label and the
// address pushed to the right. Nothing here pings a server; the host resolves
// the state and hands it in already rendered.
export const SERVER_STATUS_TONE: Record<ServerStatusState, Tone> = {
  online: "ok",
  offline: "bad",
  unknown: "neutral",
}

export function ServerStatus({ status = "unknown", label, address, className }: ServerStatusProps) {
  const tone = SERVER_STATUS_TONE[status]
  return (
    <div
      className={cn(
        "relative flex items-center gap-2 border border-solid border-line bg-panel-2 py-2 pl-[0.875rem] pr-2.5",
        CAPTION_11,
        tone === "neutral" ? "text-txt-muted" : TONE_STYLE[tone].fg,
        className,
      )}
    >
      <LeadBar tone={tone} />
      <span aria-hidden="true" className="size-[0.4375rem] shrink-0 rounded-full bg-current" />
      <span className="min-w-0 truncate">{label}</span>
      {address != null && (
        <span className="ml-auto min-w-0 truncate normal-case tracking-normal text-txt-dim">{address}</span>
      )}
    </div>
  )
}
