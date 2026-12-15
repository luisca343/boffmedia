import { cn } from "@/lib/utils"

export type ArBarTone = "cyan" | "magenta" | "amber" | "violet" | "lime"

export interface ArProgressBarProps {
  value: number
  max: number
  tone?: ArBarTone
  /** Track height in px; the radius follows it so the bar stays a capsule. */
  height?: number
  glow?: boolean
  label?: string
}

const FILL: Record<ArBarTone, string> = {
  cyan: "bg-ar-acc",
  magenta: "bg-ar-bad",
  amber: "bg-ar-acc",
  violet: "bg-ar-c4",
  lime: "bg-ar-ok",
}

export function ProgressBar({
  value,
  max,
  tone = "cyan",
  height = 8,
  glow = true,
  label,
}: ArProgressBarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
      className="overflow-hidden bg-[#3c2018]"
      style={{ height, borderRadius: height }}
    >
      <div
        className={cn(
          "h-full transition-[width] duration-[600ms] ease-[cubic-bezier(.2,.8,.2,1)]",
          FILL[tone],
          glow && "shadow-[0_0_calc(8px*var(--ar-glow))_rgb(255_194_74/.5)]",
        )}
        style={{ width: `${pct}%`, borderRadius: height }}
      />
    </div>
  )
}
