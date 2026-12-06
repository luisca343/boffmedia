import Link from "next/link"
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * The Pokédex button. Accent is the type-reactive accent of the page (orange when no
 * Pokémon is in play); it paints `--pk-accent-fill` (the accent, deepened only where no ink reaches 4.5:1) under `--pk-on-accent`.
 *
 * Pass `href` and it renders a Next link with the same look. Disabled drops to half
 * opacity with no pointer events, so there is no hover change.
 */
export type ButtonVariant = "accent" | "neutral" | "soft" | "ghost" | "bad"
export type ButtonSize = "sm" | "md" | "lg"

interface CommonProps {
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: ButtonVariant
  /** Fixed heights 32 / 36 / 44. */
  size?: ButtonSize
  /** Pending action: label stays in flow but invisible, a spinner takes its place. */
  loading?: boolean
  /** Square at the chosen height, for a lone glyph. Always pair with an `aria-label`. */
  iconOnly?: boolean
  block?: boolean
  className?: string
  children: ReactNode
}

type ButtonOnlyProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & { href?: undefined }
type LinkOnlyProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps | "href"> & {
  href: string
  prefetch?: boolean
}
export type ButtonProps = CommonProps & (ButtonOnlyProps | LinkOnlyProps)

/** The "pressed / selected" look, shared by soft buttons, filter chips and segments. */
export const PRESSED =
  "bg-[color-mix(in_oklab,var(--pk-accent-ui,#fb923c)_16%,transparent)] text-[var(--pk-accent-text,#fed7aa)] shadow-[inset_0_0_0_1px_var(--pk-accent-ui,#fb923c)]"

const VARIANT: Record<ButtonVariant, string> = {
  accent:
    "bg-[var(--pk-accent-fill,var(--pk-accent,#fb923c))] text-[var(--pk-on-accent,#0b111c)] font-bold transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[.97]",
  neutral:
    "bg-white/[0.04] text-[#cdd7e3] font-normal shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] transition-[background-color,color] hover:bg-white/[0.09] hover:text-white",
  soft: `${PRESSED} font-medium transition-[filter] hover:brightness-125`,
  ghost:
    "bg-transparent text-pk-surface-300 font-medium transition-[background-color,color] hover:bg-white/[0.06] hover:text-pk-surface-50",
  bad: "bg-red-500/10 text-red-300 font-medium shadow-[inset_0_0_0_1px_rgba(248,113,113,.4)] transition-[background-color] hover:bg-red-500/20",
}

const SIZE: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-[0.75rem]",
  md: "h-9 gap-2 rounded-[10px] px-4 text-[0.8125rem]",
  lg: "h-11 gap-2 rounded-xl px-5 text-[0.9375rem]",
}

const SQUARE: Record<ButtonSize, string> = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-9 w-9 rounded-[10px]",
  lg: "h-11 w-11 rounded-xl",
}

export function buttonClass({
  variant = "accent",
  size = "md",
  iconOnly = false,
  block = false,
}: Pick<CommonProps, "variant" | "size" | "iconOnly" | "block">) {
  return cn(
    "relative inline-flex shrink-0 items-center justify-center whitespace-nowrap leading-none",
    iconOnly ? SQUARE[size] : SIZE[size],
    VARIANT[variant],
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
    block && "w-full",
  )
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-spin motion-reduce:animate-none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Button(props: ButtonProps) {
  const { variant = "accent", size = "md", loading = false, iconOnly = false, block, className, children, ...rest } = props
  const classes = cn(buttonClass({ variant, size, iconOnly, block }), className)
  const content = loading ? (
    <>
      <Spinner />
      <span className="inline-flex items-center justify-center gap-[inherit] opacity-0">{children}</span>
    </>
  ) : (
    children
  )

  if (rest.href !== undefined) {
    const { href, ...anchor } = rest as LinkOnlyProps
    return (
      <Link href={href} {...anchor} className={classes}>
        {content}
      </Link>
    )
  }

  const { disabled, type = "button", ...button } = rest as ButtonOnlyProps
  return (
    <button
      {...button}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(classes, loading && "disabled:opacity-100")}
    >
      {content}
    </button>
  )
}
