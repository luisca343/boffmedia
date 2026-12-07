import type { ReactNode } from "react"
import { cx } from "./cx"
import { AlertIcon, OfflineIcon } from "./icons"

type StateKind = "empty" | "error" | "offline" | "unavailable"

const BOX: Record<StateKind, string> = {
  empty: "border border-mtb-line",
  error: "border border-mtb-bad-line",
  offline: "border border-mtb-line",
  unavailable: "bg-mtb-surface",
}

/**
 * The Tube-States box. `error` is a role=alert with the alert icon and its
 * label, so a failure never reads as an empty result; `offline` is a
 * role=status that says it is waiting for the network. `label` is the small
 * line above the heading (the caller passes the translated text).
 */
export function StatePanel({
  kind,
  title,
  body,
  label,
  actions,
  compact,
  className,
}: {
  kind: StateKind
  title: string
  body?: ReactNode
  label?: string
  actions?: ReactNode
  /** Drops the 300 px minimum height: a prompt inside a dialog or beside other content. */
  compact?: boolean
  className?: string
}) {
  const role = kind === "error" ? "alert" : kind === "offline" ? "status" : undefined
  return (
    <section
      role={role}
      className={cx(
        "box-border flex flex-col items-start justify-center gap-3 rounded-mtb-2xl p-7",
        !compact && "min-h-[300px]",
        BOX[kind],
        className,
      )}
    >
      {kind === "error" && label && (
        <span className="flex items-center gap-2 font-mtb text-mtb-meta font-semibold text-mtb-bad">
          <AlertIcon size={18} />
          {label}
        </span>
      )}
      {kind === "offline" && label && (
        <span className="flex items-center gap-2 font-mtb text-mtb-meta font-semibold text-mtb-ink-2">
          <OfflineIcon size={18} />
          {label}
        </span>
      )}
      <h2 className="m-0 font-mtb-display text-mtb-state text-mtb-ink [text-wrap:balance]">{title}</h2>
      {body && <p className="m-0 text-mtb-body text-mtb-ink-2">{body}</p>}
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </section>
  )
}
