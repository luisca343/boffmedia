import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react"
import { cn } from "@/lib/utils"

/**
 * Rooker's text controls. Card fill, 1px strong line, 12px corners (the same in both
 * styles). Focus is drawn by the `.rk-app :focus-visible` scope rule; the border turning
 * accent is a second cue on top of it, never a replacement (nothing here suppresses the
 * outline).
 *
 * Heights are 32 / 42 / 48. A textarea grows, so its size is a minimum height with
 * padding. `invalid` sets aria-invalid and a bad border.
 */
export type FieldSize = "sm" | "md" | "lg"

const CONTROL =
  "w-full rounded-rk-md border border-rk-line-strong bg-rk-card text-rk-fg placeholder:text-rk-fg-subtle " +
  "transition-[border-color,background-color] focus:border-rk-accent-ink " +
  "disabled:pointer-events-none disabled:opacity-50 aria-[invalid=true]:border-rk-bad"

const INPUT_SIZE: Record<FieldSize, string> = {
  sm: "h-8 px-3 text-[0.8125rem]",
  md: "h-[2.625rem] px-3 text-[0.9375rem]",
  lg: "h-12 px-3.5 text-[1rem]",
}

const TEXTAREA_SIZE: Record<FieldSize, string> = {
  sm: "min-h-8 px-3 py-1.5 text-[0.8125rem]",
  md: "min-h-[2.625rem] px-3 py-2.5 text-[0.9375rem]",
  lg: "min-h-12 px-3.5 py-3 text-[1rem]",
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** Fixed heights 32 / 42 / 48. Default md. */
  size?: FieldSize
  /** aria-invalid plus a bad border. */
  invalid?: boolean
}

export function Input({ size = "md", invalid, className, ...rest }: InputProps) {
  return (
    <input
      {...rest}
      aria-invalid={invalid || rest["aria-invalid"]}
      className={cn(CONTROL, INPUT_SIZE[size], className)}
    />
  )
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Minimum heights 32 / 42 / 48; it grows with `rows` and content. Default md. */
  size?: FieldSize
  invalid?: boolean
}

export function Textarea({ size = "md", invalid, className, ...rest }: TextareaProps) {
  return (
    <textarea
      {...rest}
      aria-invalid={invalid || rest["aria-invalid"]}
      className={cn(CONTROL, TEXTAREA_SIZE[size], "resize-none leading-[1.45]", className)}
    />
  )
}
