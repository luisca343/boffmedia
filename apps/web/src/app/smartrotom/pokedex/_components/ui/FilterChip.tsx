import Link from "next/link"
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { PRESSED } from "./Button"

/**
 * A filter toggle: 32 high, rounded rectangle. Give it `pressed` for a toggle (sets
 * aria-pressed); leave it out for a plain action chip such as "Quitar filtros".
 * With `href` it renders a link with the same look.
 */
interface Common {
  pressed?: boolean
  className?: string
  children: ReactNode
}
type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof Common> & { href?: undefined }
type AsLink = Common & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof Common | "href"> & { href: string }

const BASE =
  "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[0.8125rem] font-medium transition-[background-color,color,box-shadow]"
const IDLE =
  "bg-white/[0.03] text-pk-surface-300 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] hover:text-pk-surface-50"

export function FilterChip(props: AsButton | AsLink) {
  const { pressed, className, children, ...rest } = props
  const classes = cn(BASE, pressed ? PRESSED : IDLE, "disabled:pointer-events-none disabled:opacity-50", className)
  if (rest.href !== undefined) {
    const { href, ...anchor } = rest as Omit<AsLink, keyof Common>
    return (
      <Link href={href} {...anchor} className={classes}>
        {children}
      </Link>
    )
  }
  const { type = "button", ...button } = rest as Omit<AsButton, keyof Common>
  return (
    <button {...button} type={type} aria-pressed={pressed} className={classes}>
      {children}
    </button>
  )
}
