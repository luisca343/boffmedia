"use client"

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react"
import { cn } from "@/lib/utils"
import { Icon, type IconName } from "./Icon"
import { useFormat } from "../../_hooks/useFormat"

/**
 * One control in a post's action bar: reply, retrino, views, bookmark, share.
 *
 * The interaction is Twitter's, and it is more particular than it looks — the glyph
 * sits in a 30px disc that stays invisible until hover, when it washes with the
 * control's *own* colour (blue for reply, green for retrino) while the label tints to
 * match. Colour is therefore a property of the action, not of the theme, and each
 * variant is a literal class pair rather than an interpolated one.
 */
export type ActionVariant = "accent" | "rt" | "heart"

const TONE: Record<ActionVariant, { on: string; wash: string }> = {
  accent: { on: "group-hover:text-rk-accent-ink", wash: "group-hover:bg-rk-accent/15" },
  rt: { on: "group-hover:text-rk-ok-ink", wash: "group-hover:bg-rk-rt/15" },
  heart: { on: "group-hover:text-rk-heart-ink", wash: "group-hover:bg-rk-heart/15" },
}

const ACTIVE: Record<ActionVariant, string> = {
  accent: "text-rk-accent-ink",
  rt: "text-rk-ok-ink",
  heart: "text-rk-heart-ink",
}

export interface ActionBtnProps {
  /** An icon name, or a fully custom glyph (the reaction control passes its own). */
  icon: IconName | ReactNode
  count?: number
  /** accent | rt | heart are the actions' own documented colours, not meanings. */
  variant?: ActionVariant
  active?: boolean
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
  fillActive = true,
  label,
  onClick,
  disabled = false,
  buttonRef,
  buttonProps,
}: ActionBtnProps) {
  const { fmt } = useFormat()
  const t = TONE[variant]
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
        "group inline-flex items-center gap-1.5 rounded-rk-pill p-[0.3125rem] text-[0.8125rem] font-semibold tabular-nums",
        "transition-colors",
        active ? ACTIVE[variant] : "text-rk-fg-subtle",
        disabled ? "pointer-events-none opacity-50" : t.on,
      )}
    >
      <span className={cn("grid h-[1.875rem] w-[1.875rem] place-items-center rounded-full transition-colors", t.wash)}>
        {typeof icon === "string" ? (
          <Icon name={icon as IconName} size={18} fill={active && fillActive} />
        ) : (
          icon
        )}
      </span>
      {count != null && <span className="min-w-[0.875rem] text-left">{count ? fmt(count) : ""}</span>}
    </button>
  )
}
