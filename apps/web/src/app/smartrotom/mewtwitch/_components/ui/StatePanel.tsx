import type { ReactNode } from "react"
import { Caps } from "./Caps"
import { cx } from "./cx"
import { OfflineIcon } from "./icons"
import { Panel, type PanelTone } from "./Panel"

type StateKind = "empty" | "error" | "offline" | "ended" | "unavailable"

const TONE: Record<StateKind, PanelTone> = {
  empty: "pending",
  unavailable: "pending",
  ended: "pending",
  offline: "warn",
  error: "live",
}

/**
 * The Twitch-States panel (D-09) on `Panel`: 3 px top bar by state, heading in
 * `text-mtw-h3`, text in `text-mtw-body`. `error` is a role=alert with the mono
 * code line, so a failure never reads as an empty result; `offline` is a
 * role=status in the warn tone. `tag` is a StatusTag above the heading (ended).
 * The caller passes translated text.
 */
export function StatePanel({
  kind,
  title,
  body,
  code,
  tag,
  actions,
  className,
}: {
  kind: StateKind
  title: string
  body?: ReactNode
  /** Mono error code line, e.g. "ERROR 503 · helix/streams". */
  code?: string
  tag?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  const role = kind === "error" ? "alert" : kind === "offline" ? "status" : undefined
  return (
    <Panel
      as="section"
      tone={TONE[kind]}
      role={role}
      className={cx("flex min-h-[260px] flex-col items-start justify-center gap-3 p-6", className)}
    >
      {kind === "offline" && <OfflineIcon size={24} className="text-mtw-warn-text" />}
      {tag}
      {code && <Caps tone="live">{code}</Caps>}
      <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink [text-wrap:balance]">{title}</h2>
      {body && <p className="m-0 max-w-[640px] font-mtw text-mtw-body text-mtw-ink-2">{body}</p>}
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </Panel>
  )
}
