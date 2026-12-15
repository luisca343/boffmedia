import type { HTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"

export type ArPanelTone = "void" | "deep" | "cyan" | "magenta" | "cream"

export interface ArPanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  tone?: ArPanelTone
  /** Hero panels get a warm light cast around them. */
  glow?: boolean
  tight?: boolean
  /**
   * Clip children to the panel's rounded box. On by default. Turn it OFF when
   * something inside has to escape the panel: an autocomplete dropdown, a popover.
   */
  clip?: boolean
  /** Extra classes for the inner (padded) layer. */
  innerClassName?: string
}

// A panel is a painted lacquer box. `void` is the everyday one, `deep` the darker
// recess, `cyan` the lit (amber rim), `magenta` the red machine body and `cream` the
// paper plaque used for tables and plaques.
const TONE: Record<ArPanelTone, string> = {
  void: "bg-ar-bg-2 border-ar-line",
  deep: "bg-[#1a0c09] border-ar-line",
  cyan: "bg-ar-bg-2 border-ar-acc/60",
  magenta: "bg-[#3f0f0b] border-[#2a0907]",
  cream: "bg-ar-tile border-ar-tile-line text-[#2a1512]",
}

export function Panel({
  children,
  tone = "void",
  glow = false,
  tight,
  clip = true,
  className,
  innerClassName,
  ...rest
}: ArPanelProps) {
  return (
    <div
      className={cn(
        "rounded-[14px] border-2",
        clip ? "overflow-hidden" : "overflow-visible",
        TONE[tone],
        glow && "shadow-[0_0_calc(30px*var(--ar-glow))_rgb(255_194_74/.35)]",
        className,
      )}
      {...rest}
    >
      <div className={cn("relative z-[1]", tight ? "p-3" : "p-5", innerClassName)}>{children}</div>
    </div>
  )
}
