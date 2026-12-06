import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { SR_FOCUS_RING } from "./focus"

/**
 * Tone label: 24px tall, 11px text, readable ink on a tinted fill (>=4.5:1 every tone).
 * Tones: accent · ok · warn · bad · info · neutral — the same vocabulary as SrNotice.
 * Static by default (a div). For a pressable badge pass `onClick` or `asChild`: it renders a
 * real <button> (or your element) with the focus-ring and disabled recipes.
 */
const badgeVariants = cva(
  cn(
    "inline-flex h-6 items-center justify-center gap-1",
    "font-display font-bold not-italic leading-none tabular-nums",
    "text-[0.6875rem] px-2 border border-solid transition-colors",
  ),
  {
    variants: {
      variant: {
        accent: "bg-sr-accent border-sr-accent text-sr-accent-ink",
        ok: "bg-sr-ok-soft border-sr-ok text-sr-ok-ink",
        warn: "bg-sr-warn-soft border-sr-warn text-sr-warn-ink",
        bad: "bg-sr-bad-soft border-sr-bad text-sr-bad-ink",
        info: "bg-sr-info-soft border-sr-info text-sr-info-ink",
        neutral: "bg-sr-neutral-soft border-sr-line-2 text-sr-neutral-ink",
      },
    },
    defaultVariants: {
      variant: "accent",
    },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof badgeVariants> {
  /** Render the child element as the badge (a link, say). Makes it pressable. */
  asChild?: boolean
  /** Pressable only: dims it, drops hover and pointer events. */
  disabled?: boolean
}

const PRESSABLE = cn(
  "cursor-pointer hover:brightness-125 active:translate-y-px",
  SR_FOCUS_RING,
  "disabled:opacity-50 disabled:pointer-events-none",
)

function SmartRotomBadge({ className, variant, asChild = false, disabled, onClick, ...props }: BadgeProps) {
  const pressable = asChild || onClick !== undefined
  const classes = cn(
    badgeVariants({ variant }),
    pressable && PRESSABLE,
    pressable && disabled && "opacity-50 pointer-events-none",
    className,
  )
  if (asChild) return <Slot className={classes} onClick={onClick} aria-disabled={disabled || undefined} {...props} />
  if (onClick !== undefined) {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        disabled={disabled}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      />
    )
  }
  return <div className={classes} {...(props as React.HTMLAttributes<HTMLDivElement>)} />
}

export { SmartRotomBadge, badgeVariants }
