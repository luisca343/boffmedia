import * as React from "react"
import { cn } from "../cn"
import { getLink } from "../i18n"
import { Icon, type IconName } from "./icon"
import { Spinner } from "./spinner"

export type ButtonVariant = "default" | "pri" | "ghost" | "danger"
export type ButtonSize = "sm" | "md" | "lg"
/** `loud`: Saira caps with the chamfer, for pages, forms and dialogs.
 *  `quiet`: body-font sentence case, square, for tool chrome (Controls board). */
export type ButtonVoice = "loud" | "quiet"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  voice?: ButtonVoice
  icon?: IconName
  iconRight?: IconName
  loading?: boolean
  href?: string
  /** Anchor-only attributes; only meaningful together with `href`. */
  target?: React.HTMLAttributeAnchorTarget
  rel?: string
}

/** Colours travel as --cut-line / --cut-fill rather than a CSS border or
 *  background: the shape is a `.cut-frame`, so the stroke is painted geometry.
 *
 *  Every variant moves BOTH stroke and fill on hover, which is the grammar the
 *  rest of the kit already uses (Panel, IconButton and Chip all hover
 *  border-color + background). `ghost` gains its box on hover instead of only
 *  recolouring text — it is the most-used variant and had no hover surface.
 *
 *  Focus: `focus-cut` (see @boffmedia/tailwind-config) — a `clip-path` clips an
 *  `outline` away with the rest of the box, so the ring is the shape's own stroke
 *  thickened to 3px. It is accent-bright by default; a variant whose stroke is
 *  already that colour re-points `--focus-line` instead: `pri` goes to the ink
 *  colour, `danger` stays red. */
export const BTN_VARIANTS: Record<ButtonVariant, string> = {
  default: cn(
    "[--cut-line:var(--line-2)] [--cut-fill:var(--bg)] text-txt",
    "hover:[--cut-line:var(--text)] hover:[--cut-fill:var(--panel-2)]",
    "active:[--cut-fill:var(--line)]",
  ),
  pri: cn(
    "[--cut-line:var(--accent)] [--cut-fill:var(--accent)] text-accent-ink",
    "hover:[--cut-line:var(--accent-bright)] hover:[--cut-fill:var(--accent-bright)]",
    "active:[--cut-line:color-mix(in_srgb,var(--accent)_82%,black)] active:[--cut-fill:color-mix(in_srgb,var(--accent)_82%,black)]",
    // --naranja-ink, not an `--accent-ink`: the token is spelled brand-side and
    // only Tailwind's `accent.ink` alias renames it. It is declared once at
    // :root, so it holds in both themes.
    "[--focus-line:var(--naranja-ink)]",
  ),
  ghost: cn(
    "[--cut-line:transparent] [--cut-fill:transparent] text-txt-muted",
    "hover:[--cut-line:var(--line-2)] hover:[--cut-fill:var(--panel-2)] hover:text-accent-bright",
    "active:[--cut-fill:var(--line)]",
  ),
  danger: cn(
    "[--cut-line:var(--bad)] [--cut-fill:var(--bg)] text-bad",
    "hover:[--cut-fill:var(--bad)] hover:text-white",
    "active:[--cut-fill:color-mix(in_srgb,var(--bad)_82%,black)]",
    "[--focus-line:var(--bad)]",
  ),
}

/** The chassis every action control shares — Button and IconButton both build on
 *  it, so an icon-only action sits flush beside a labelled one.
 *
 *  Geometry is the kit's dominant corner: a bottom-right chamfer, the same one
 *  Input, Chip, Menu, Popover and Toast already use. (It used to be `.cut`'s
 *  slanted parallelogram, which made the button the only leaning box on the
 *  page.) The stroke is 1px to match every other bordered primitive. */
export const BTN_BASE = cn(
  "cut-frame cut-frame-tag [--cut-w:1px]",
  "relative inline-flex items-center justify-center whitespace-nowrap select-none no-underline",
  "transition-[color,transform] duration-fast ease-std active:translate-y-px motion-reduce:active:translate-y-0",
  "before:transition-[background] before:duration-fast before:ease-std after:transition-[background] after:duration-fast after:ease-std",
  "focus-cut",
)

/** One control scale — 32 / 40 / 48 — held by an explicit height rather than
 *  padding, so a Button, an IconButton and an Input line up in a toolbar
 *  whatever type each of them carries. */
export const BTN_BOX: Record<ButtonSize, string> = {
  sm: "h-control-sm px-[0.875rem] chamfer-8",
  md: "h-control-md px-5 chamfer-8",
  lg: "h-control-lg px-7 chamfer-12",
}

/** The two voices. Loud takes its size from TYPE below; quiet is one size (14)
 *  and square, so its `chamfer-0` must come after BTN_BOX in cn(). */
export const BTN_VOICE: Record<ButtonVoice, string> = {
  loud: "font-display font-bold not-italic uppercase tracking-display",
  quiet: "font-body font-medium normal-case tracking-normal text-14/none chamfer-0",
}

// Board type steps for the loud voice (Controls board: 12 / 14 / 16).
const TYPE: Record<ButtonSize, string> = {
  // line-height is pinned to 1 via the `/none` token: a bare `leading-none` is
  // stripped by tailwind-merge when it sits next to an arbitrary `text-[..px]`.
  sm: "text-12/none",
  md: "text-14/none",
  lg: "text-16/none",
}

const GAP: Record<ButtonSize, string> = { sm: "gap-1.5", md: "gap-2", lg: "gap-2.5" }

export function Button({
  className,
  variant = "default",
  size = "md",
  voice = "loud",
  icon,
  iconRight,
  loading,
  href,
  children,
  disabled,
  type = "button",
  onClick,
  ...props
}: ButtonProps) {
  const iconSize = size === "lg" ? 17 : size === "sm" ? 13 : 15
  const cls = cn(
    BTN_BASE,
    BTN_VARIANTS[variant] || BTN_VARIANTS.default,
    BTN_BOX[size] || BTN_BOX.md,
    BTN_VOICE[voice] || BTN_VOICE.loud,
    voice === "loud" && (TYPE[size] || TYPE.md),
    // Busy is not disabled: a loading button keeps its full colour and shows the
    // spinner; only a disabled one is dimmed.
    (disabled || loading) && "pointer-events-none",
    disabled && !loading && "opacity-disabled",
    loading && "cursor-default",
    className,
  )

  const inner = (
    <>
      {loading && <Spinner aria-hidden="true" className="absolute top-1/2 left-1/2 -mt-2 -ml-2" />}
      <span className={cn("inline-flex items-center justify-center", GAP[size] || GAP.md, loading && "invisible")}>
        {icon && <Icon name={icon} size={iconSize} />}
        {children}
        {iconRight && <Icon name={iconRight} size={iconSize} />}
      </span>
    </>
  )

  if (href !== undefined && !loading) {
    const aProps = props as React.AnchorHTMLAttributes<HTMLAnchorElement>
    if (href.startsWith("/")) {
      const HostLink = getLink()
      return (
        <HostLink data-btn className={cls} href={href} onClick={onClick as unknown as React.MouseEventHandler<HTMLAnchorElement>} {...aProps}>
          {inner}
        </HostLink>
      )
    }
    return (
      <a data-btn className={cls} href={href} onClick={onClick as unknown as React.MouseEventHandler<HTMLAnchorElement>} {...aProps}>
        {inner}
      </a>
    )
  }

  return (
    <button
      data-btn
      className={cls}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={(e) => {
        if (loading) return
        onClick?.(e)
      }}
      {...props}
    >
      {inner}
    </button>
  )
}
