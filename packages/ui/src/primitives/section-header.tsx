import * as React from "react"
import { cn } from "../cn"
import { CAPTION_11 } from "./caption"

export interface SectionHeaderProps {
  title: React.ReactNode
  /** Heading element. Default `h2`. */
  as?: "h2" | "h3"
  /** `section` is the page-level header (display, clamp 24-30px); `panel` is the 20px block header. */
  level?: "section" | "panel"
  /** Goes on the heading element (for `aria-labelledby`). */
  id?: string
  count?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

const BAR =
  "relative flex-none font-display font-extrabold italic uppercase before:absolute before:left-0 before:top-[0.14em] before:bottom-[0.06em] before:w-1 before:bg-gradient-to-b before:from-accent before:to-[color-mix(in_srgb,var(--accent)_30%,transparent)] before:content-['']"

const TITLE = {
  section: cn(BAR, "pl-[0.9375rem] text-[clamp(1.5rem,4vw,1.875rem)] leading-[0.92]"),
  panel: cn(BAR, "pl-3 text-20 leading-none"),
} as const

/** Accent-barred heading · dashed thread · mono description and count · actions slot.
 *  The one section-header recipe: `TxSection` and the platform pages build on it. */
export function SectionHeader({ title, as = "h2", level = "section", id, count, description, actions, className }: SectionHeaderProps) {
  const H = as
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", level === "panel" && "gap-x-3", className)}>
      <H id={id} className={TITLE[level]}>
        {title}
      </H>
      <span aria-hidden="true" className="min-w-0 flex-1 border-t border-dashed border-line" />
      {description && (
        <span className={cn(CAPTION_11, "inline-flex flex-none items-center gap-[0.4375rem] text-txt-dim [&_svg]:text-info")}>
          {description}
        </span>
      )}
      {count != null && <span className={cn(CAPTION_11, "flex-none tracking-caps-wide text-txt-muted")}>{count}</span>}
      {actions && <div className="flex flex-none items-center gap-2">{actions}</div>}
    </div>
  )
}
