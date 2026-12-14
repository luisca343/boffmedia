"use client"

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react"
import { cn } from "@/lib/utils"
import { Icon, type IconName } from "./Icon"
import { useFormat } from "../../_hooks/useFormat"

/**
 * One control in a post's action bar: reply, retrino, views, bookmark, share.
 *
 * A 34px-tall control, muted at rest; hovering lifts a soft wash behind it and tints
 * the glyph and the count with the control's *own* colour (accent for reply and
 * bookmark, green for retrino, pink for the like). Colour is therefore a property of
 * the action, not of the ink, and each variant is a literal class pair rather than an
 * interpolated one. The row keeps its size in every state: nothing here changes the
 * box on hover or press.
 */
export type ActionVariant = "accent" | "rt" | "heart"

const TONE: Record<ActionVariant, string> = {
  accent: "hover:bg-rk-accent/15 hover:text-rk-accent-ink",
  rt: "hover:bg-rk-rt/15 hover:text-rk-rt",
  heart: "hover:bg-rk-heart/15 hover:text-rk-heart",
}

const ACTIVE: Record<ActionVariant, string> = {
  accent: "text-rk-accent-ink",
  rt: "text-rk-rt",
  heart: "text-rk-heart",
}

export interface ActionBtnProps {
  /** An icon name, or a fully custom glyph (the reaction control passes its own). */
  icon: IconName | ReactNode
  count?: number
  /** accent | rt | heart are the actions' own documented colours, not meanings. */
  variant?: ActionVariant
  active?: boolean
  /** Replaces the active colour (the reaction control tints with the reaction picked). */
  activeClassName?: string
  /** Off for the reaction control, whose glyph handles its own fill. */
  fillActive?: boolean
  label: string
  onClick?: () => void
  /** Held while the action's mutation is in flight, so a double-tap cannot fire it twice. */
  disabled?: boolean
  /** The underlying button, for callers that manage focus (the reaction tray). */
  buttonRef?: Ref<HTMLButtonElement>
  /** Extra button attributes (aria-haspopup, aria-expanded, key handlers). */
  buttonProps?: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "onClick" | "disabled" | "type">
}

export function ActionBtn({
  icon,
  count,
  variant = "accent",
  active = false,
  activeClassName,
  fillActive = true,
  label,
  onClick,
  disabled = false,
  buttonRef,
  buttonProps,
}: ActionBtnProps) {
  const { fmt } = useFormat()
  return (
    <button
      {...buttonProps}
      ref={buttonRef}
      type="button"
      onClick={(e) => {
        // The whole card is a click target that opens the post — an action must not
        // also navigate.
        e.stopPropagation()
        onClick?.()
      }}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "inline-flex h-[2.125rem] min-w-[2.125rem] items-center justify-center gap-1.5 rounded-[0.5625rem] px-2 text-[0.8125rem] font-semibold tabular-nums",
        "transition-colors",
        active ? (activeClassName ?? ACTIVE[variant]) : "text-rk-fg-muted",
        disabled ? "pointer-events-none opacity-50" : TONE[variant],
      )}
    >
      {typeof icon === "string" ? (
        <Icon name={icon as IconName} size={18} fill={active && fillActive} />
      ) : (
        icon
      )}
      {count != null && count > 0 && <span className="text-left">{fmt(count)}</span>}
    </button>
  )
}
