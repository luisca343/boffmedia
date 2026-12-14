import Link from "next/link"
import type { ReactNode } from "react"
import { cx, Icon, type ButtonTone, type IconName } from "../boletin"

/** A kit button that goes to another screen: a real link (open in a new tab, copy the address), not a button that pushes. */
export function LinkButton({
  href,
  tone,
  size,
  icon,
  className,
  style,
  children,
}: {
  href: string
  tone?: ButtonTone
  size?: "sm" | "lg"
  icon?: IconName
  className?: string
  style?: React.CSSProperties
  children: ReactNode
}) {
  return (
    <Link href={href} className={cx("btn", tone, size, className)} style={style}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  )
}
