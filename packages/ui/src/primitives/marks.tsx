import { cn } from "../cn"
import { Icon } from "./icon"
import { TONE_STYLE, type Tone } from "./tone"

/** Overlay-button card recipe. A navigating card is a non-interactive
 *  `relative isolate` container whose FIRST child is
 *  `<button type="button" className={CARD_HIT} aria-labelledby={titleId} onClick={open} />`;
 *  nested interactive zones get `relative z-local-2`, decorative absolute
 *  children above it get `pointer-events-none`. No role=button, tabIndex or
 *  onKeyDown: Enter and Space come from the native button. */
export const CARD_HIT =
  "absolute inset-0 z-local-1 m-0 cursor-pointer border-0 bg-transparent p-0 focus-inset [--focus-line:var(--accent)]"

/** Inset 4px bar on the leading edge. The host element must be `relative`.
 *  An absolutely positioned span is used instead of an inset box-shadow because
 *  `.cut-frame` paints its fill in a ::before inside the clip stacking context,
 *  which would cover a shadow. Used by selection AND alerts. */
export function LeadBar({ tone = "accent", className }: { tone?: Tone; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-y-0 left-0 w-1", TONE_STYLE[tone].bar, className)}
    />
  )
}

/** Trailing 18px orange check on a selected card or chip. */
export function CheckMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-[1.125rem] shrink-0 place-items-center cut-tag chamfer-4 bg-accent text-accent-ink",
        className,
      )}
    >
      <Icon name="check" size={12} />
    </span>
  )
}

/** 13px rotated square: hollow when off, accent ring with a 7px core when on. */
export function RadioMark({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-[0.8125rem] shrink-0 rotate-45 place-items-center border",
        checked ? "border-accent" : "border-line-dim",
        className,
      )}
    >
      {checked ? <span className="size-[0.4375rem] bg-accent" /> : null}
    </span>
  )
}
