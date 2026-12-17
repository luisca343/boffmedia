import * as React from "react"
import { cn } from "@/lib/utils"

/** The GPS primary action: a 56 px rounded call to action. `loading` locks it while a route starts. */
export function GpButton({
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full border-0 bg-gp-route px-6 font-semibold text-[1rem] text-white shadow-[0_6px_18px_-6px_rgb(62_30_140/0.55)] transition-[background,transform] duration-150",
        "hover:bg-gp-route-dk active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      {loading ? <span aria-hidden className="inline-block h-3 w-3 animate-pulse rounded-full bg-current" /> : null}
      {children}
    </button>
  )
}
