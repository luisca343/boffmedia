import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * The arcade's button, in Cabina. `accent` is the red pulsador with a chrome ring (the one
 * main action of a screen), `amber` the amber pulsador (a second action), `neutral` the
 * plain lacquer, `soft` a tinted fill, `ghost` an amber outline, `bad` the destructive
 * one and `cyan` a flat amber fill. The names are the neon-era ones on purpose, so the
 * screens that have not been redesigned yet keep compiling and read in Cabina colours.
 */
export type ArButtonVariant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "cyan" | "amber"
export type ArButtonSize = "sm" | "md" | "lg"

export interface ArButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  children?: ReactNode
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: ArButtonVariant
  /** Targets 36 / 44 / 56 px (the pulsadores go to 62 at `lg`). */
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

const PULSADOR: Record<"accent" | "amber", string> = {
  accent: "ar-pulsa ar-pulsa-red",
  amber: "ar-pulsa ar-pulsa-amber",
}

const FLAT: Record<Exclude<ArButtonVariant, "accent" | "amber">, string> = {
  neutral:
    "rounded-lg border-2 border-ar-line bg-ar-bg-3 text-ar-ink hover:bg-ar-hover shadow-[inset_0_-3px_0_rgb(0_0_0/.35)]",
  soft: "rounded-lg border-2 border-ar-pri/60 bg-ar-pri/20 text-ar-bad hover:bg-ar-pri/30",
  ghost: "rounded-lg border-2 border-ar-acc/60 bg-transparent text-ar-acc hover:bg-ar-acc/10",
  bad: "rounded-lg border-2 border-white/20 bg-ar-bad text-ar-acc-ink hover:brightness-110 shadow-[inset_0_-3px_0_rgb(0_0_0/.25)]",
  cyan: "rounded-lg border-2 border-ar-acc bg-ar-acc text-ar-acc-ink hover:brightness-110 shadow-[inset_0_-3px_0_rgb(0_0_0/.25)]",
}

const FLAT_SIZE: Record<ArButtonSize, string> = {
  sm: "h-9 px-3 text-[14px]",
  md: "h-11 px-4 text-[15px]",
  lg: "h-14 px-7 text-[18px]",
}

const FLAT_SQUARE: Record<ArButtonSize, string> = {
  sm: "h-9 w-9 px-0 text-[14px]",
  md: "h-11 w-11 px-0 text-[15px]",
  lg: "h-14 w-14 px-0 text-[18px]",
}

const PULSADOR_SIZE: Record<ArButtonSize, string> = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-11 px-5 text-[15px]",
  lg: "min-h-[62px] px-[34px] text-[19px]",
}

const PULSADOR_SQUARE: Record<ArButtonSize, string> = {
  sm: "h-9 w-9 px-0 text-[13px]",
  md: "h-11 w-11 px-0 text-[15px]",
  lg: "h-[62px] w-[62px] px-0 text-[19px]",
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
  const pulsador = variant === "accent" || variant === "amber"
  const base = cn(
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap",
    pulsador ? "font-ar-display font-normal leading-none" : "font-ar font-bold leading-none no-underline",
    pulsador
      ? iconOnly
        ? PULSADOR_SQUARE[size]
        : PULSADOR_SIZE[size]
      : iconOnly
        ? FLAT_SQUARE[size]
        : FLAT_SIZE[size],
    pulsador ? PULSADOR[variant] : FLAT[variant as keyof typeof FLAT],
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
        base,
        // Disabled: half opacity and no hover. Loading keeps full colour.
        "disabled:cursor-not-allowed",
        disabled && !loading && "opacity-50",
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
