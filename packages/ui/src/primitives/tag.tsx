import * as React from "react"
import { cn } from "../cn"
import { Icon, type IconName } from "./icon"
import { TONE_STYLE, type Tone } from "./tone"

export interface StatusTagProps {
  tone?: Tone
  /** Leading icon, 14px. */
  icon?: IconName
  /** Leading 6px dot (ignored when `icon` is set). */
  dot?: boolean
  title?: string
  children: React.ReactNode
  className?: string
}

/** An inline status label (named StatusTag: `Tag` is already the tag icon in this barrel): sentence case, 13px, medium weight, coloured by tone.
 *  No box, no fill, no uppercase, no mono; never wraps.
 *
 *  used_by: every status label in the desktop mod list, mod browser, options and
 *  library cards. why_not_existing: Badge is the boxed headline pill and stays
 *  for one headline state per card. */
export function StatusTag({ tone = "neutral", icon, dot, title, children, className }: StatusTagProps) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap font-body text-13 font-medium leading-none",
        TONE_STYLE[tone].ink,
        className,
      )}
    >
      {icon ? (
        <Icon name={icon} size={14} aria-hidden="true" className="shrink-0" />
      ) : dot ? (
        <i aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      ) : null}
      {children}
    </span>
  )
}
