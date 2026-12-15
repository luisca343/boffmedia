import { cn } from "@/lib/utils"

export interface LedProps {
  /** What the dot matrix shows. Short: a count, `n/7`, `h:mm`, `--` when there is none. */
  value: string | number
  /** Small caption in front of the box (the HUD's "Premio"). Visible text, read with the value. */
  label?: string
  /** `sm` 18px (inside a bar), `md` 22px (the default), `lg` 32px (a headline readout). */
  size?: "sm" | "md" | "lg"
  /**
   * When the figure alone says too little ("3/7"), give the sentence a screen reader
   * should hear instead. The box then becomes an image with this name and the dots are hidden.
   */
  "aria-label"?: string
  className?: string
}

const SIZE = {
  sm: "min-h-[30px] text-[18px]",
  md: "text-[22px]",
  lg: "text-[32px] arq-699:text-[28px]",
} as const

/**
 * The amber dot-matrix counter of the arcade. A figure on a black LED panel with a chrome
 * edge; the dots are a mask over the text, so it stays real, selectable, translatable text.
 */
export function Led({ value, label, size = "md", "aria-label": ariaLabel, className }: LedProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      {label && <span className="font-ar-mono text-[12px] text-ar-dim">{label}</span>}
      <span
        className={cn("ar-ledbox", size === "sm" && "min-h-[30px]")}
        role={ariaLabel ? "img" : undefined}
        aria-label={ariaLabel}
      >
        <b aria-hidden={ariaLabel ? true : undefined} className={cn("ar-led-n font-ar-mono", SIZE[size])}>
          {value}
        </b>
      </span>
    </span>
  )
}
