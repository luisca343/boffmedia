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
 * The shared control chrome: white fill, 1.5px plum border. The border turns accent
 * on focus, and the app-wide focus outline (the scope rule) draws on top of it, so
 * no control suppresses its own. Heights are 32 / 40 / 48 — the same as Button — and
 * every control below shares the chrome, so they must never diverge.
 */
export type ControlSize = "sm" | "md" | "lg"

const CONTROL =
  "w-full rounded-wp-sm border-wp border-wp-line/24 bg-white font-wp font-bold text-wp-fg " +
  "shadow-[inset_0_1px_2px_rgba(223,63,137,.05)] transition-[border-color,box-shadow,background-color] duration-150 " +
  "placeholder:font-bold placeholder:text-wp-fg-subtle " +
  "enabled:hover:border-wp-line/46 focus:border-wp-accent " +
  "disabled:pointer-events-none disabled:opacity-50"

const CONTROL_SIZE: Record<ControlSize, string> = {
  sm: "h-8 px-2.5 text-[0.78125rem]",
  md: "h-10 px-[0.8125rem] text-[0.84375rem]",
  lg: "h-12 px-4 text-[0.9375rem]",
}

const TEXTAREA_SIZE: Record<ControlSize, string> = {
  sm: "min-h-14 px-2.5 py-1.5 text-[0.78125rem]",
  md: "min-h-16 px-[0.8125rem] py-2.5 text-[0.84375rem]",
  lg: "min-h-20 px-4 py-3 text-[0.9375rem]",
}

type SizeProp = { size?: ControlSize }

export function Input({
  className,
  size = "md",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & SizeProp) {
  return <input className={cn(CONTROL, CONTROL_SIZE[size], className)} {...props} />
}

/** A ₽ amount input. The teal-free pink ₽ prefix marks it as *you setting a price*,
 *  as opposed to `<Price>`, which is a price being quoted *to* you. */
export function PriceInput({
  className,
  size = "md",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> & SizeProp) {
  return (
    <div className="relative flex-1">
      <span className="pointer-events-none absolute left-[0.8125rem] top-1/2 -translate-y-1/2 font-wp font-extrabold text-wp-accent-ink">
        ₽
      </span>
      <input
        type="number"
        className={cn(CONTROL, CONTROL_SIZE[size], "wp-num pl-7", className)}
        {...props}
      />
    </div>
  )
}

export function Textarea({
  className,
  size = "md",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & SizeProp) {
  return <textarea className={cn(CONTROL, TEXTAREA_SIZE[size], "resize-y leading-relaxed", className)} {...props} />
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
        className={cn(CONTROL, CONTROL_SIZE[size], "cursor-pointer appearance-none pr-9", className)}
        {...props}
      >
        {children}
      </select>
      <Icon
        name="chevD"
        size={14}
        stroke={2.4}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-wp-fg-subtle"
      />
    </div>
  )
}

/**
 * The pill toggle. The knob slides on the bouncy ease, so it lands with a tiny
 * overshoot — the same motion signature as the buttons.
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
        "relative h-[1.4375rem] w-10 flex-none rounded-wp-pill transition-colors duration-200",
        "disabled:pointer-events-none disabled:opacity-50",
        on ? "bg-wp-accent" : "bg-wp-line/[.4]",
        className,
      )}
    >
      <i
        className={cn(
          "absolute top-[2.5px] h-[1.125rem] w-[1.125rem] rounded-wp-pill bg-white shadow-[0_2px_4px_rgba(0,0,0,.2)]",
          "transition-[left] duration-200 ease-wp motion-reduce:transition-none",
          on ? "left-[1.1875rem]" : "left-[2.5px]",
        )}
      />
    </button>
  )
}

/** The square checkbox in the filter rail. */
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
      className={cn(
        "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-wp text-[0.84375rem] font-bold",
        "transition-colors duration-100 enabled:hover:bg-wp-panel-2 disabled:pointer-events-none disabled:opacity-50",
        on ? "text-wp-fg" : "text-wp-fg-muted",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-[1.1875rem] w-[1.1875rem] flex-none items-center justify-center rounded-[7px] border-2 text-wp-on-accent transition-colors duration-100",
          on ? "border-wp-accent bg-wp-accent" : "border-wp-line/46",
        )}
      >
        {on && <Icon name="check" size={12} stroke={3} />}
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
      <input type="range" className={cn("wp-range h-1.5 w-full", className)} {...props} />
      <style jsx global>{`
        .wp-range {
          -webkit-appearance: none;
          appearance: none;
          border-radius: 999px;
          background: rgb(var(--wp-line) / 0.25);
        }
        .wp-range:disabled {
          opacity: 0.5;
          pointer-events: none;
        }
        .wp-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 999px;
          background: rgb(var(--wp-accent));
          border: 3px solid #fff;
          box-shadow: 0 3px 8px rgba(223, 63, 137, 0.5);
          cursor: pointer;
        }
        .wp-range::-moz-range-thumb {
          width: 18px;
          height: 18px;
          box-sizing: border-box;
          border-radius: 999px;
          background: rgb(var(--wp-accent));
          border: 3px solid #fff;
          box-shadow: 0 3px 8px rgba(223, 63, 137, 0.5);
          cursor: pointer;
        }
      `}</style>
    </>
  )
}
