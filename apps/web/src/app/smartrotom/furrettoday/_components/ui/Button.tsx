import { forwardRef, useId } from "react";

/**
 * Furret control grammar: variant accent|neutral|soft|ghost|bad (+ the named
 * extras `ink` and `cyan`), size sm|md|lg at 44/48/56, `loading` and one
 * disabled recipe. Furret stays large on purpose. Focus is never suppressed
 * here: the `.ft-app :focus-visible` rule draws the ring.
 */
type Variant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "ink" | "cyan";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  accent: "bg-ft-pink text-ft-ink shadow-ft-pop-sm",
  neutral: "bg-ft-yellow text-ft-ink shadow-ft-pop-sm",
  soft: "bg-ft-pink-soft text-ft-ink shadow-ft-pop-sm",
  ghost: "bg-transparent text-ft-ink shadow-none hover:bg-ft-ink/5",
  bad: "bg-ft-bad text-white shadow-ft-pop-sm",
  ink: "bg-ft-ink text-ft-yellow shadow-ft-pop-sm",
  cyan: "bg-ft-cyan text-ft-ink shadow-ft-pop-sm",
};

const SQUARE: Record<Size, string> = {
  sm: "size-11 px-0 text-xs",
  md: "size-12 px-0 text-sm",
  lg: "size-14 px-0 text-base",
};

const SIZE: Record<Size, string> = {
  sm: "h-11 min-h-11 px-3.5 text-xs",
  md: "h-12 min-h-11 px-5 text-sm",
  lg: "h-14 min-h-11 px-7 text-base",
};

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
  );
}

/**
 * The press-print button: ink outline, hard offset shadow, and on hover the
 * whole slab shifts up-left so the shadow grows — as if you were lifting it off
 * the page. `ghost` opts out of the lift entirely (it has no shadow to grow).
 */
export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    size?: Size;
    /** Square at the chosen height (40/48/56) for a lone glyph. Always pair with an aria-label. */
    iconOnly?: boolean;
    /** Pending action: label stays in flow but invisible, a spinner is centred, clicks are blocked. */
    loading?: boolean;
    /**
     * Why the button is disabled. Rendered as text under the button and linked
     * with aria-describedby, so the reason is never only a hover tooltip.
     */
    reason?: string;
  }
>(function Button(
  {
    variant = "accent",
    size = "md",
    loading = false,
    iconOnly = false,
    disabled,
    reason,
    className,
    children,
    ...props
  },
  ref,
) {
  const reasonId = useId();
  const showReason = Boolean(reason) && Boolean(disabled);
  const lift =
    variant === "ghost"
      ? ""
      : "enabled:hover:-translate-x-0.5 enabled:hover:-translate-y-0.5 enabled:hover:shadow-ft-pop-md enabled:active:translate-x-px enabled:active:translate-y-px enabled:active:shadow-ft-pop-xs";

  const button = (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-describedby={showReason ? reasonId : props["aria-describedby"]}
      aria-busy={loading || undefined}
      className={[
        "font-ft-ui border-ft relative inline-flex items-center justify-center gap-2 whitespace-nowrap",
        "rounded-ft-pill border-ft-ink font-extrabold uppercase tracking-[0.06em]",
        "transition-[transform,box-shadow,background-color] duration-150",
        "disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none",
        loading ? "pointer-events-none" : "",
        "motion-reduce:transition-none motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0",
        VARIANT[variant],
        iconOnly ? SQUARE[size] : SIZE[size],
        lift,
        className ?? "",
      ].join(" ")}
      {...props}
    >
      {loading ? (
        <>
          <Spinner />
          <span className="inline-flex items-center justify-center gap-2 opacity-0">
            {children}
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );

  if (!showReason) return button;
  return (
    <span className="inline-flex flex-col items-start gap-1">
      {button}
      <span id={reasonId} className="font-ft-ui text-xs font-semibold text-ft-deck">
        {reason}
      </span>
    </span>
  );
});
