import type { HTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

export type PanelTone = "pending" | "warn" | "live" | "none"

/** The 3 px top bar says the state at a glance (D-09): grey waiting, amber reconnecting or offline, red failure. */
const BAR: Record<PanelTone, string> = {
  pending: "border-t-mtw-tally border-t-mtw-pending",
  warn: "border-t-mtw-tally border-t-mtw-warn",
  live: "border-t-mtw-tally border-t-mtw-live",
  none: "",
}

export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, "className" | "children"> {
  tone?: PanelTone
  as?: "div" | "section" | "article" | "aside"
  className?: string
  children: ReactNode
}

/** `mtw-surface` with a `mtw-line-2` frame and the state bar on top. Square: panels never round. */
export function Panel({ tone = "none", as: Tag = "div", className, children, ...rest }: PanelProps) {
  return (
    <Tag className={cx("box-border border border-mtw-line-2 bg-mtw-surface", BAR[tone], className)} {...rest}>
      {children}
    </Tag>
  )
}
