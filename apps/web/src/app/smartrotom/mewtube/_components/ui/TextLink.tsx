import Link from "next/link"
import type { ReactNode } from "react"
import { cx } from "./cx"

/** Standalone text link: a 32 px target, hover to the accent text colour. Internal by default. */
export function TextLink({
  href,
  external,
  className,
  children,
}: {
  href: string
  external?: boolean
  className?: string
  children: ReactNode
}) {
  const classes = cx(
    "inline-flex min-h-8 items-center font-mtb text-mtb-ink-2 transition-colors hover:text-mtb-accent-text",
    className,
  )
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {children}
      </a>
    )
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  )
}

/** The same look for an action that is not a navigation (Reintentar). */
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
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex min-h-8 items-center font-mtb text-mtb-ink-2 transition-colors hover:text-mtb-accent-text",
        className,
      )}
    >
      {children}
    </button>
  )
}
