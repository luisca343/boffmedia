import type { ReactNode } from "react"
import { cx } from "./controls"
import { Icon, type IconName } from "./Icon"

export type Tone = "pend" | "live" | "bad" | "ok" | "neu" | "gold"

/** A boxed status label: a code-style tag in the tone's ink. */
export function Tag({ tone = "neu", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("tag", `t-${tone}`, className)}>{children}</span>
}

/** The rubber-stamp verdict on a detail pane. Text, not decoration: screen readers read it. */
export function Stamp({ tone = "neu", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("stamp", `t-${tone}`, className)}>{children}</span>
}

/** A status dot: filled when `on`, hollow when off. Purely visual, pair it with text. */
export function Dot({ on = true, className }: { on?: boolean; className?: string }) {
  return <span className={cx("dot", !on && "off", className)} aria-hidden="true" />
}

/**
 * The reason a control is disabled, printed beside it (never only in a tooltip).
 * Give it an `id` and point the control's `aria-describedby` at it.
 */
export function Why({ id, icon = "lock", children }: { id?: string; icon?: IconName; children: ReactNode }) {
  return (
    <span id={id} className="why">
      <Icon name={icon} />
      {children}
    </span>
  )
}
