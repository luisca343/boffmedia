import * as React from "react"
import { cn } from "../cn"
import { CAPTION_11 } from "./caption"

export interface Crumb {
  label: React.ReactNode
  href?: string
  /** Marks the page the user is on (aria-current="page"). Defaults to the last item. */
  current?: boolean
}

export interface CrumbsProps {
  items: Crumb[]
  className?: string
}

export function Crumbs({ items, className }: CrumbsProps) {
  return (
    <nav
      className={cn(
        CAPTION_11,
        "flex items-center gap-[0.625rem] font-medium text-txt-dim",
        className,
      )}
    >
      {items.map((it, i) => {
        const current = it.current ?? i === items.length - 1
        return (
          <React.Fragment key={i}>
            {i > 0 && (
              <span aria-hidden="true" className="text-line-2">
                /
              </span>
            )}
            {it.href ? (
              <a
                href={it.href}
                aria-current={current ? "page" : undefined}
                className="focus-ring inline-flex min-h-6 items-center text-txt-muted hover:text-accent-bright"
              >
                {it.label}
              </a>
            ) : (
              <span aria-current={current ? "page" : undefined} className="text-txt">
                {it.label}
              </span>
            )}
          </React.Fragment>
        )
      })}
    </nav>
  )
}
