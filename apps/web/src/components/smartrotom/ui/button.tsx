import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { SR_FOCUS_CUT } from "./focus"

/**
 * The SmartRotom control grammar (board 01): sizes by fixed height 32/40/48 with the
 * cut at height/4 (8/10/12px), five variants, one focus recipe, one disabled recipe,
 * one loading recipe. Call sites never override height, padding or text size.
 *
 * Every variant keeps a border and a `--cut-line` (transparent at rest where it has no
 * stroke) so the focus recipe can recolour the stroke on all four edges.
 */
const buttonVariants = cva(
  cn(
    "cut cut-edge-slant [--cut-w:2px] relative inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    "font-display font-semibold not-italic leading-none",
    "border-2 border-solid no-underline",
    "transition-[background,border-color,color,transform] duration-[140ms] active:translate-y-px",
    SR_FOCUS_CUT,
  ),
  {
    variants: {
      variant: {
        // filled accent — the primary CTA
        accent:
          "font-bold uppercase tracking-[0.08em] bg-sr-accent border-sr-accent [--cut-line:var(--sr-accent)] text-sr-accent-ink hover:bg-sr-accent-bright hover:border-sr-accent-bright hover:[--cut-line:var(--sr-accent-bright)]",
        // outline — neutral / secondary action
        neutral:
          "bg-transparent border-sr-line-2 [--cut-line:var(--sr-line-2)] text-sr-txt hover:border-sr-accent hover:[--cut-line:var(--sr-accent)] hover:text-sr-accent-bright",
        // soft-filled, no stroke at rest — low-emphasis inline action
        soft:
          "bg-sr-accent-soft border-transparent [--cut-line:transparent] text-sr-accent-bright hover:bg-sr-panel-2",
        // text-only
        ghost:
          "bg-transparent border-transparent [--cut-line:transparent] text-sr-txt-muted hover:text-sr-accent-bright",
        // destructive — reads as danger at rest (red stroke + red label)
        bad:
          "bg-transparent border-sr-bad [--cut-line:var(--sr-bad)] text-sr-bad-ink hover:bg-sr-bad-soft",
      },
      size: {
        sm: "h-8 [--cut:8px] px-4 text-xs",
        md: "h-10 [--cut:10px] px-5 text-[0.8125rem]",
        lg: "h-12 [--cut:12px] px-7 text-[0.9375rem]",
      },
      // Square at the same three heights. Needs an aria-label.
      iconOnly: {
        true: "px-0",
        false: "",
      },
    },
    compoundVariants: [
      { iconOnly: true, size: "sm", className: "w-8" },
      { iconOnly: true, size: "md", className: "w-10" },
      { iconOnly: true, size: "lg", className: "w-12" },
    ],
    defaultVariants: {
      variant: "accent",
      size: "md",
      iconOnly: false,
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    Omit<VariantProps<typeof buttonVariants>, "iconOnly"> {
  asChild?: boolean
  /** Square button at the chosen height. Give it an `aria-label`. */
  iconOnly?: boolean
  /**
   * Pending action: keeps the width and colour, swaps the label for a spinner, sets
   * `aria-busy` and stops clicks. Without `asChild` only; a slotted child is left alone.
   */
  loading?: boolean
}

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

const SmartRotomButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, iconOnly, asChild = false, loading = false, disabled, children, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button"
    const classes = cn(
      buttonVariants({ variant, size, iconOnly }),
      // Disabled: .5, no hover, no pointer events. Loading is not "disabled" visually.
      disabled && !loading && "opacity-50",
      (disabled || loading) && "pointer-events-none",
      className,
    )
    if (asChild) {
      return (
        <Comp className={classes} ref={ref} aria-disabled={disabled || undefined} {...props}>
          {children}
        </Comp>
      )
    }
    return (
      <Comp
        className={classes}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <Spinner />
            {/* Kept in flow, only hidden from sight: the width does not move and the name stays. */}
            <span className="inline-flex items-center justify-center gap-2 opacity-0">{children}</span>
          </>
        ) : (
          children
        )}
      </Comp>
    )
  },
)
SmartRotomButton.displayName = "SmartRotomButton"

export { SmartRotomButton, buttonVariants }
