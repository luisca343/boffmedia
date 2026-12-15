"use client"

import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  ReactNode,
} from "react"
import { cn } from "@/lib/utils"
import { Icon } from "./Icon"

/**
 * The shared control chrome (the `wp-inp` / `wp-sel` / `wp-money-inp` classes): surface
 * fill, 1px control border, the app-wide accent focus outline. Heights are 32 / 40 / 48,
 * the same as Button, and every control below shares the chrome, so they must never
 * diverge.
 */
export type ControlSize = "sm" | "md" | "lg"

const CONTROL_SIZE: Record<ControlSize, string> = {
  sm: "!h-8 !px-2.5 text-[0.8125rem]",
  md: "",
  lg: "!h-12 !px-4 text-[0.9375rem]",
}

const TEXTAREA_SIZE: Record<ControlSize, string> = {
  sm: "!min-h-14 !px-2.5 !py-1.5 text-[0.8125rem]",
  md: "",
  lg: "!min-h-20 !px-4 !py-3 text-[0.9375rem]",
}

type SizeProp = { size?: ControlSize }

export function Input({
  className,
  size = "md",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & SizeProp) {
  return <input className={cn("wp-inp", CONTROL_SIZE[size], className)} {...props} />
}

/** A ₽ amount input. The ₽ prefix (money's colour) marks it as *you setting a price*. */
export function PriceInput({
  className,
  size = "md",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> & SizeProp) {
  return (
    <label className={cn("wp-money-inp flex-1", size === "sm" && "!h-9", size === "lg" && "!h-12")}>
      <span aria-hidden="true" className="wp-rub">
        ₽
      </span>
      <input type="number" inputMode="numeric" className={className} {...props} />
    </label>
  )
}

export function Textarea({
  className,
  size = "md",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & SizeProp) {
  return <textarea className={cn("wp-inp", TEXTAREA_SIZE[size], className)} {...props} />
}

export function Select({
  className,
  children,
  size = "md",
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & SizeProp) {
  return (
    <div className="relative">
      <select
        className={cn(
          "wp-inp cursor-pointer appearance-none pr-9 font-bold",
          CONTROL_SIZE[size],
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <Icon
        name="chevD"
        size={14}
        stroke={2.4}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-wp-ink-3"
      />
    </div>
  )
}

/**
 * The switch. A 38x22 track with a sliding knob; `label` is required because an
 * unlabelled switch is unusable to a screen reader.
 */
export function Toggle({
  on,
  onChange,
  label,
  disabled,
  className,
}: {
  on: boolean
  onChange: (next: boolean) => void
  /** Required: an unlabelled switch is unusable to a screen reader. */
  label: string
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-[22px] w-[38px] flex-none rounded-[11px] transition-colors duration-150",
        on ? "bg-wp-accent" : "bg-wp-line-2",
        className,
      )}
    >
      <i
        className={cn(
          "absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full bg-wp-surface shadow-[0_1px_2px_rgba(0,0,0,.25)]",
          "transition-transform duration-150 motion-reduce:transition-none",
          on && "translate-x-4",
        )}
      />
    </button>
  )
}

/** The checkbox row of the filter rail: box, label, optional count (`wp-n`) set by the caller. */
export function Checkbox({
  on,
  onChange,
  children,
  disabled,
  className,
}: {
  on: boolean
  onChange: (next: boolean) => void
  children: ReactNode
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn("wp-chk", on && "wp-on", className)}
    >
      <span className="wp-box">
        <Icon name="check" size={14} stroke={3} />
      </span>
      {children}
    </button>
  )
}

/**
 * The range slider. Native `input[type=range]` cannot be styled by Tailwind
 * utilities (the thumb lives behind a vendor pseudo-element), so this is the one
 * place in the app that reaches for inline `<style>` — the sanctioned escape hatch
 * for what Tailwind genuinely cannot express.
 */
export function Range({
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <>
      <input type="range" className={cn("wp-range h-6 w-full", className)} {...props} />
      <style jsx global>{`
        .wp-range {
          -webkit-appearance: none;
          appearance: none;
          background: transparent;
          margin: 0;
        }
        .wp-range:disabled {
          opacity: 0.5;
          pointer-events: none;
        }
        .wp-range::-webkit-slider-runnable-track {
          height: 6px;
          border-radius: 999px;
          background: rgb(var(--wp-line-2));
        }
        .wp-range::-moz-range-track {
          height: 6px;
          border-radius: 999px;
          background: rgb(var(--wp-line-2));
        }
        .wp-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          margin-top: -6px;
          width: 18px;
          height: 18px;
          border-radius: 999px;
          background: rgb(var(--wp-accent));
          border: 3px solid rgb(var(--wp-surface));
          box-shadow: 0 1px 4px rgba(42, 21, 38, 0.35);
          cursor: pointer;
        }
        .wp-range::-moz-range-thumb {
          width: 18px;
          height: 18px;
          box-sizing: border-box;
          border-radius: 999px;
          background: rgb(var(--wp-accent));
          border: 3px solid rgb(var(--wp-surface));
          box-shadow: 0 1px 4px rgba(42, 21, 38, 0.35);
          cursor: pointer;
        }
      `}</style>
    </>
  )
}
