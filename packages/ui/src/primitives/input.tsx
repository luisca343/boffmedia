import * as React from "react"
import { cn } from "../cn"

// Shared chassis for text inputs, selects and textareas (.sn-input / .sn-select / .sn-textarea).
// Height, padding, type size and chamfer come from INPUT_SIZE; Textarea carries its own padding.
export const INPUT_BASE = cn(
  "w-full font-body text-15 font-normal leading-[1.4] text-txt",
  "bg-base [[data-theme=light]_&]:bg-panel border border-solid border-line-2",
  "cut-tag cut-tag-edge [--cut-line:var(--line-2)]",
  "transition-[border-color,background] duration-fast ease-std outline-none",
  "focus:border-accent focus:[--cut-line:var(--accent)] placeholder:text-txt-dim",
  "disabled:opacity-disabled disabled:cursor-not-allowed",
)

export type InputSize = "sm" | "md" | "lg"

/** One scale for Input, Select and SearchInput: the 32 / 40 / 48px control
 *  heights Button and IconButton use, so a toolbar of mixed controls sits on
 *  one line. */
export const INPUT_SIZE: Record<InputSize, string> = {
  sm: "h-control-sm px-2.5 text-13 chamfer-8",
  md: "h-control-md px-[0.8125rem] text-15 chamfer-8",
  lg: "h-control-lg px-4 text-16 chamfer-12",
}

/** Strips the frame so a control can live inside a wrapper that draws it
 *  (Field with `labelPosition="inside"`). */
export const INPUT_BARE =
  "border-0 bg-transparent [--cut-line:transparent] focus:[--cut-line:transparent] h-full flex-1 min-w-0"

/** The native `size` attribute (a character width nobody set) gives way to the
 *  control scale, matching Button. */
export type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> & {
  size?: InputSize
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input({ className, size = "md", ...props }, ref) {
  return <input ref={ref} className={cn(INPUT_BASE, INPUT_SIZE[size], className)} {...props} />
})

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(INPUT_BASE, "py-[0.6875rem] px-[0.8125rem] chamfer-8 min-h-[5.625rem] resize-y", className)}
      {...props}
    />
  )
})
