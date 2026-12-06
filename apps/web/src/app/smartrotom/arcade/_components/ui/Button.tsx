import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * The arcade's button. `accent` is the magenta primary, `neutral` the quiet
 * glass fill, `soft` a tinted fill, `ghost` a transparent cyan outline, `bad`
 * the destructive neon. `cyan` (system) and `amber` (reward) are named extras.
 */
export type ArButtonVariant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "cyan" | "amber"
export type ArButtonSize = "sm" | "md" | "lg"

export interface ArButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  children?: ReactNode
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: ArButtonVariant
  /** Fixed heights 32 / 40 / 48. */
  size?: ArButtonSize
  icon?: ReactNode
  iconRight?: ReactNode
  full?: boolean
  /** Pending action: label stays in flow but invisible, a spinner takes its place. */
  loading?: boolean
  /** Square at the chosen height, for a lone glyph. Always pair with an `aria-label`. */
  iconOnly?: boolean
  /** Renders the same skin as a next/link anchor (one tab stop). `disabled` gives a non-focusable span with aria-disabled; `type` and `loading` are ignored. */
  href?: string
  target?: "_blank" | "_self"
}

// Each filled variant is a lit plastic cabinet button: a light gradient top to
// bottom, a white inner bevel on the top edge, a dark one on the bottom, and a
// wide coloured bloom underneath. The off-token gradient stops (the light ends
// of each ramp) are the sanctioned multi-layer-gradient exception. The dark
// label ink passes 4.5:1 at every stop, bottom included.
const VARIANT: Record<ArButtonVariant, string> = {
  accent:
    "text-ar-on-accent border-white/[.18] " +
    "bg-[linear-gradient(180deg,#ff5fbf_0%,rgb(var(--ar-magenta))_55%,rgb(var(--ar-magenta-3))_100%)] " +
    "shadow-[inset_0_1px_0_rgb(255_255_255/.35),inset_0_-2px_0_rgb(0_0_0/.35),0_8px_26px_-8px_rgb(var(--ar-magenta)/.6)]",
  cyan:
    "text-[#001016] border-white/25 " +
    "bg-[linear-gradient(180deg,rgb(var(--ar-cyan-2))_0%,rgb(var(--ar-cyan))_55%,#008faa_100%)] " +
    "shadow-[inset_0_1px_0_rgb(255_255_255/.55),inset_0_-2px_0_rgb(0_0_0/.25),0_8px_26px_-8px_rgb(var(--ar-cyan)/.65)]",
  amber:
    "text-[#1c0e00] border-white/25 " +
    "bg-[linear-gradient(180deg,#ffd685_0%,rgb(var(--ar-amber))_55%,#b07000_100%)] " +
    "shadow-[inset_0_1px_0_rgb(255_255_255/.55),inset_0_-2px_0_rgb(0_0_0/.3),0_8px_26px_-8px_rgb(var(--ar-amber)/.6)]",
  neutral: "bg-white/[.04] text-ar-ink border-white/10 normal-case tracking-normal",
  soft: "bg-ar-magenta/[.12] text-ar-magenta-2 border-ar-magenta/30",
  ghost:
    "bg-transparent text-ar-cyan border-ar-cyan/45 shadow-[inset_0_0_20px_rgb(var(--ar-cyan)/.08)]",
  bad:
    "text-ar-on-accent border-white/[.22] " +
    "bg-[linear-gradient(180deg,#ff8794_0%,rgb(var(--ar-danger))_55%,rgb(var(--ar-danger-3))_100%)]",
}

const SIZE: Record<ArButtonSize, string> = {
  sm: "h-8 px-3 text-[0.6875rem]",
  md: "h-10 px-4 text-[0.75rem]",
  lg: "h-12 px-[1.375rem] text-[0.875rem]",
}

const SQUARE: Record<ArButtonSize, string> = {
  sm: "h-8 w-8 px-0 text-[0.6875rem]",
  md: "h-10 w-10 px-0 text-[0.75rem]",
  lg: "h-12 w-12 px-0 text-[0.875rem]",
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

export function Button({
  children,
  variant = "accent",
  size = "md",
  icon,
  iconRight,
  full,
  loading = false,
  iconOnly = false,
  href,
  target,
  disabled,
  className,
  type = "button",
  ...rest
}: ArButtonProps) {
  const content = (
    <>
      {icon}
      {children}
      {iconRight}
    </>
  )
  const base = cn(
    "ar-lift relative inline-flex select-none items-center justify-center gap-2 rounded-lg border",
    "font-ar font-semibold uppercase tracking-[0.08em] leading-none",
    iconOnly ? SQUARE[size] : SIZE[size],
    VARIANT[variant],
    full && "w-full",
    className,
  )
  if (href !== undefined) {
    if (disabled) {
      return (
        <span
          aria-disabled="true"
          title={rest.title}
          aria-label={rest["aria-label"]}
          className={cn(base, "pointer-events-none opacity-50")}
        >
          {content}
        </span>
      )
    }
    return (
      <Link
        href={href}
        target={target}
        rel={target === "_blank" ? "noopener noreferrer" : undefined}
        onClick={rest.onClick as unknown as MouseEventHandler<HTMLAnchorElement> | undefined}
        title={rest.title}
        aria-label={rest["aria-label"]}
        className={base}
      >
        {content}
      </Link>
    )
  }
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "ar-lift relative inline-flex select-none items-center justify-center gap-2 rounded-lg border",
        "font-ar font-semibold uppercase tracking-[0.08em] leading-none",
        // Disabled: half opacity, no hover, no pointer events. Loading keeps full colour.
        "disabled:pointer-events-none",
        disabled && !loading && "opacity-50",
        iconOnly ? SQUARE[size] : SIZE[size],
        VARIANT[variant],
        full && "w-full",
        className,
      )}
    >
      {loading ? (
        <>
          <Spinner />
          <span className="inline-flex items-center justify-center gap-2 opacity-0">{content}</span>
        </>
      ) : (
        content
      )}
    </button>
  )
}
