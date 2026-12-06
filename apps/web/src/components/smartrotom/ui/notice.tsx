import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Inline message in a tone: a 4px bar on sr-panel, optional icon, a title and a cause line,
 * an optional action slot. Tones: accent · ok · warn · bad · info · neutral, shared with
 * SmartRotomBadge. `bad` is announced as an alert, every other tone as status.
 */
const noticeVariants = cva(
  "flex items-center gap-3 border border-sr-line border-l-4 border-solid bg-sr-panel px-4 py-2.5 text-sr-txt",
  {
    variants: {
      variant: {
        accent: "border-l-sr-accent",
        ok: "border-l-sr-ok",
        warn: "border-l-sr-warn",
        bad: "border-l-sr-bad",
        info: "border-l-sr-info",
        neutral: "border-l-sr-neutral",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
)

const iconTone = {
  accent: "text-sr-accent-bright",
  ok: "text-sr-ok",
  warn: "text-sr-warn",
  bad: "text-sr-bad",
  info: "text-sr-info",
  neutral: "text-sr-neutral",
} as const

export interface SrNoticeProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title">,
    VariantProps<typeof noticeVariants> {
  /** Leading icon element (an @boffmedia/ui icon). Tinted in the tone; give it aria-hidden. */
  icon?: React.ReactNode
  title?: React.ReactNode
  /** The cause or the next step, under the title. */
  children?: React.ReactNode
  /** Trailing slot, normally a SmartRotomButton. */
  action?: React.ReactNode
}

function SrNotice({ variant, icon, title, children, action, className, role, ...props }: SrNoticeProps) {
  const tone = variant ?? "neutral"
  return (
    <div
      role={role ?? (tone === "bad" ? "alert" : "status")}
      className={cn(noticeVariants({ variant: tone }), className)}
      {...props}
    >
      {icon ? <span className={cn("inline-flex flex-shrink-0 [&>svg]:size-4", iconTone[tone])}>{icon}</span> : null}
      <div className="min-w-0 flex-1 text-[0.8125rem] leading-snug">
        {title ? <p className="font-display font-semibold text-sr-txt">{title}</p> : null}
        {children ? <div className={title ? "text-sr-txt-muted" : "text-sr-txt"}>{children}</div> : null}
      </div>
      {action ? <div className="flex-shrink-0">{action}</div> : null}
    </div>
  )
}

export { SrNotice, noticeVariants }
