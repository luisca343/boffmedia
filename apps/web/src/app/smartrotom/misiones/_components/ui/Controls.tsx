"use client"

import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes } from "react"
import { cn } from "@/lib/utils"
import { Icon } from "./Icon"

export type ButtonVariant = "accent" | "neutral" | "soft" | "ghost" | "bad" | "wood"
export type ControlSize = "sm" | "md" | "lg"

const VARIANT: Record<ButtonVariant, string> = {
  // The loud voice: gold leaf, dark ink at every gradient stop.
  accent:
    "bg-gradient-to-b from-ms-gold-2 to-ms-gold-fill text-[#1e120a] border-ms-gold-4 shadow-[inset_0_1px_0_rgba(255,255,255,.4),0_2px_0_rgba(0,0,0,.2)] hover:-translate-y-px hover:brightness-110",
  // Pressed out of the same paper the quests are written on.
  neutral:
    "bg-gradient-to-b from-ms-paper-1 to-ms-paper-3 text-ms-ink-1 border-ms-ink-3 shadow-[inset_0_1px_0_rgba(255,255,255,.4),0_2px_0_rgba(0,0,0,.2)] hover:-translate-y-px hover:brightness-110",
  // A wash of gold on the paper: quiet, still reads as a button.
  soft: "bg-ms-gold-2/20 text-ms-gold-ink border-ms-gold-3/60 hover:bg-ms-gold-2/30",
  ghost: "bg-transparent border-transparent text-ms-ink-2 hover:bg-ms-ink-1/10 hover:text-ms-ink-1",
  // Destructive: paper with a red stamp border and dark-wax label.
  bad: "bg-gradient-to-b from-ms-paper-1 to-ms-paper-3 text-ms-seal-completed border-ms-stamp-red shadow-[inset_0_1px_0_rgba(255,255,255,.4),0_2px_0_rgba(0,0,0,.2)] hover:-translate-y-px hover:brightness-110",
  // Burnt wood — the only button that reads on the rail or the desk.
  wood: "bg-gradient-to-b from-ms-board-frame to-[#18100a] text-ms-gold-1 border-ms-board-frame-hi shadow-[inset_0_1px_0_rgba(255,255,255,.06),0_2px_0_rgba(0,0,0,.3)] hover:-translate-y-px hover:brightness-110",
}

const SIZES: Record<ControlSize, string> = {
  sm: "h-8 px-3 text-[0.6875rem]",
  md: "h-10 px-4 text-[0.8125rem]",
  lg: "h-12 px-5 text-[0.9375rem]",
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

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Always pass one: the default is `accent`, the loudest voice. */
  variant?: ButtonVariant
  /** Fixed heights 32 / 40 / 48; Field and Select share them. */
  size?: ControlSize
  /** Pending action: keeps the width, shows a spinner, sets aria-busy and stops clicks. */
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "accent", size = "md", loading = false, disabled, className, type = "button", children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[3px] border-[1.5px] font-ms-uppercase uppercase tracking-[.10em] transition-[transform,filter,background-color] duration-100",
        "active:translate-y-px disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        loading && "pointer-events-none",
        SIZES[size],
        VARIANT[variant],
        className,
      )}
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
    </button>
  )
})

/** Parchment chip — the board's filters. */
export const Chip = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }>(
  function Chip({ active = false, className, type = "button", ...props }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        aria-pressed={active}
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-[0.3125rem] font-ms-uppercase text-[0.6875rem] uppercase tracking-[.12em] transition-[filter,background-color,box-shadow] duration-150",
          "disabled:pointer-events-none disabled:opacity-50",
          active
            ? "border-ms-gold-4 bg-gradient-to-b from-ms-gold-2 to-ms-gold-fill text-[#1e120a] shadow-[inset_0_1px_0_rgba(255,255,255,.45),0_0_12px_-3px_rgb(var(--ms-gold-2))]"
            : "border-ms-ink-3 bg-gradient-to-b from-ms-paper-2 to-ms-paper-3 text-ms-ink-2 shadow-[inset_0_1px_0_rgba(255,255,255,.35)] enabled:hover:brightness-105",
          className,
        )}
        {...props}
      />
    )
  },
)

const FIELD_SIZES: Record<ControlSize, string> = {
  sm: "h-8 text-[0.8125rem]",
  md: "h-10 text-sm",
  lg: "h-12 text-base",
}

/** Ink-well input — pressed into the paper, not floating over it. */
export const Field = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { size?: ControlSize }>(function Field(
  { size = "md", className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "w-full rounded-sm border border-ms-ink-3 bg-ms-paper-2 bg-gradient-to-b from-white/30 to-transparent px-3.5",
        FIELD_SIZES[size],
        "font-ms text-ms-ink-1 shadow-[inset_0_2px_4px_rgba(60,40,20,.15)]",
        "placeholder:italic placeholder:text-ms-ink-3 focus-visible:border-ms-ink-1 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  )
})

/** The same field, with the lens tucked inside it. */
export function SearchField({
  className,
  size,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { size?: ControlSize }) {
  return (
    <div className={cn("relative", className)}>
      <Field type="search" size={size} className="pl-9" {...props} />
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ms-ink-3">
        <Icon.Search size={14} />
      </span>
    </div>
  )
}

const SELECT_SIZES: Record<ControlSize, string> = {
  sm: "h-8 text-[0.8125rem]",
  md: "h-10 text-[0.8125rem]",
  lg: "h-12 text-[0.9375rem]",
}

export const Select = forwardRef<HTMLSelectElement, Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & { size?: ControlSize }>(function Select(
  { size = "md", className, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        "rounded-sm border border-ms-ink-3 bg-ms-paper-2 px-3 font-ms-uppercase uppercase tracking-[.10em] text-ms-ink-1",
        SELECT_SIZES[size],
        "shadow-[inset_0_2px_4px_rgba(60,40,20,.15)] focus-visible:border-ms-ink-1 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  )
})
