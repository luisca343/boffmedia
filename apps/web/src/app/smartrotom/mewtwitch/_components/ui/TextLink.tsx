import Link from "next/link"
import type { ReactNode } from "react"
import { cx } from "./cx"

const BASE =
  "inline-flex min-h-8 items-center font-mtw text-mtw-meta text-mtw-ink-2 transition-colors hover:text-mtw-pick-soft"

/** Standalone text link: a 32 px target, hover to `mtw-pick-soft`. Internal by default. */
export function TextLink({
  href,
  external,
  onClick,
  className,
  children,
}: {
  href: string
  external?: boolean
  /** Runs on press, for a link inside the rail drawer that must close it. */
  onClick?: () => void
  className?: string
  children: ReactNode
}) {
  const classes = cx(BASE, className)
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={classes}>
        {children}
      </a>
    )
  }
  return (
    <Link href={href} onClick={onClick} className={classes}>
      {children}
    </Link>
  )
}

/** The same look for an action that is not a navigation (Reintentar as a link). */
export function TextButton({
  onClick,
  className,
  children,
}: {
  onClick: () => void
  className?: string
  children: ReactNode
}) {
  return (
    <button type="button" onClick={onClick} className={cx(BASE, className)}>
      {children}
    </button>
  )
}
