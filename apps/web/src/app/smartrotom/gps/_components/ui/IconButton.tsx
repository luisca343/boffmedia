import * as React from "react"
import { cn } from "@/lib/utils"

/** A 52 px round icon control on the map. `label` is the accessible name; the glyph is decorative. */
export function GpIconButton({
  label,
  pressed,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; pressed?: boolean }) {
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn(
        "grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-white text-gp-ink shadow-[0_6px_16px_-6px_rgb(24_55_74/0.55)]",
        "hover:bg-gp-paper disabled:opacity-50",
        pressed && "bg-gp-route text-white",
        className,
      )}
    >
      {children}
    </button>
  )
}
