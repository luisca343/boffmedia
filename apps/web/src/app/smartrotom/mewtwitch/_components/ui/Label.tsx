import type { HTMLAttributes, ReactNode } from "react"
import { cx } from "./cx"

export interface LabelProps extends Omit<HTMLAttributes<HTMLElement>, "className" | "children"> {
  /** `h2` for a section label, `span` or `p` for inline and toolbar text. */
  as?: "h2" | "span" | "p"
  tone?: "muted" | "soft" | "live"
  className?: string
  children: ReactNode
}

const TONE = { muted: "text-mtw-ink-3", soft: "text-mtw-ink-2", live: "text-mtw-live-text" } as const

/** Sentence-case label: `text-mtw-label` (Inter 13 600) in `mtw-ink-3`. Section labels, the rail's section, the toolbar status. */
export function Label({ as: Tag = "span", tone = "muted", className, children, ...rest }: LabelProps) {
  return (
    <Tag className={cx("m-0 font-mtw text-mtw-label", TONE[tone], className)} {...rest}>
      {children}
    </Tag>
  )
}
