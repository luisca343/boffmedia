import type { ReactNode } from "react"
import Link from "next/link"
import { Icon, type IconName } from "./Icon"

/**
 * Gobierno control grammar: variant accent|neutral|soft|ghost|bad (+ `gold`, a named
 * Gobierno extra for official-record actions), size sm|md|lg at a fixed height of
 * 32/40/48, `iconOnly` for the square, `loading`, and one disabled recipe.
 *
 * `neutral` is the bordered paper button; `ghost` is the transparent one.
 * Pass `href` and the same skin renders as a `<Link>` (one tab stop, no nested <button>): use it
 * for navigation instead of wrapping a Button in a Link. `disabled` + `href` renders aria-disabled,
 * out of the tab order and without pointer events.
 * Focus is never suppressed here: the `.gt-app :focus-visible` rule draws the ring.
 */
type ButtonVariant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "gold"
type ButtonSize = "sm" | "md" | "lg"

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  accent: "bg-gt-accent text-white border-gt-accent hover:bg-gt-accent-strong shadow-gt-sm",
  neutral: "bg-gt-paper-0 text-gt-ink-700 border-gt-line-strong hover:bg-gt-paper-1 shadow-gt-sm",
  soft: "bg-gt-accent-tint text-gt-accent-strong border-transparent hover:brightness-95",
  ghost: "bg-transparent text-gt-ink-600 border-transparent hover:bg-gt-paper-1",
  bad: "bg-gt-danger text-white border-gt-danger hover:brightness-90 shadow-gt-sm",
  // Deepened fill so the white label passes 4.5:1 at rest and on hover.
  gold: "bg-gt-gold-700 text-white border-gt-gold-700 hover:bg-gt-gold-800 hover:border-gt-gold-800 shadow-gt-sm",
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: "h-8 px-[0.6875rem] text-xs gap-1.5",
  md: "h-10 px-4 text-[0.8125rem] gap-[0.4375rem]",
  lg: "h-12 px-[1.375rem] text-[0.90625rem] gap-2",
}

const ICON_ONLY_CLASS: Record<ButtonSize, string> = {
  sm: "size-8 text-xs",
  md: "size-10 text-[0.8125rem]",
  lg: "size-12 text-[0.90625rem]",
}

const ICON_SIZE: Record<ButtonSize, number> = { sm: 14, md: 15, lg: 16 }

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="pointer-events-none absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 animate-spin motion-reduce:animate-none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Button({
  children,
  onClick,
  variant = "accent",
  size = "md",
  iconOnly = false,
  loading = false,
  icon,
  iconRight,
  disabled,
  title,
  type = "button",
  className = "",
  "aria-label": ariaLabel,
  href,
  target,
}: {
  children?: ReactNode
  onClick?: () => void
  variant?: ButtonVariant
  size?: ButtonSize
  /** Square button at the chosen height. Give it an `aria-label`. */
  iconOnly?: boolean
  /** Pending action: the label stays in flow but invisible, a spinner is centred, clicks are blocked. */
  loading?: boolean
  icon?: IconName
  iconRight?: IconName
  disabled?: boolean
  title?: string
  type?: "button" | "submit"
  className?: string
  "aria-label"?: string
  /** Renders a Link-styled anchor instead of a <button>. `type` and `loading` are ignored. */
  href?: string
  target?: "_blank" | "_self"
}) {
  const inner = (
    <>
      {icon && <Icon name={icon} size={ICON_SIZE[size]} />}
      {children}
      {iconRight && <Icon name={iconRight} size={ICON_SIZE[size]} />}
    </>
  )
  const cls = `relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-gt-sm border font-gt font-bold tracking-[.02em] transition-[background-color,border-color,color,box-shadow] duration-150 ${VARIANT_CLASS[variant]} ${iconOnly ? ICON_ONLY_CLASS[size] : SIZE_CLASS[size]} ${disabled ? "opacity-50" : ""} ${disabled || loading ? "pointer-events-none" : ""} ${className}`
  if (href !== undefined) {
    return (
      <Link
        href={href}
        target={target}
        rel={target === "_blank" ? "noopener noreferrer" : undefined}
        onClick={onClick}
        title={title}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        className={cls}
      >
        {inner}
      </Link>
    )
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      title={title}
      aria-label={ariaLabel}
      className={cls}
    >
      {loading ? (
        <>
          <Spinner />
          <span className="inline-flex items-center justify-center gap-1.5 opacity-0">{inner}</span>
        </>
      ) : (
        inner
      )}
    </button>
  )
}
