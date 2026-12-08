import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface BoardSignProps {
  /** The screen's name — the page's only h1. */
  title: string
  /** Shown in the sign's own text, after the title: «El Tablón · 12». */
  count?: number
  /** A hanging tag under the sign (`.ms-etiq`), e.g. where the player stands. */
  children?: ReactNode
  className?: string
}

/** The wooden sign that heads En ruta and El Tablón. */
export function BoardSign({ title, count, children, className }: BoardSignProps) {
  return (
    <div className={cn("flex flex-wrap items-start gap-x-2", className)}>
      <h1 className="ms-rotulo font-ms-sign">
        {title}
        {count === undefined ? null : <span aria-hidden="true"> · </span>}
        {count === undefined ? null : <span>{count}</span>}
      </h1>
      {children}
    </div>
  )
}
