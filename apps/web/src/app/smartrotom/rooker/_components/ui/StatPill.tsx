import { cn } from "@/lib/utils"
import { Icon, type IconName } from "./Icon"

/**
 * One tile in the trainer-stat row on a profile: CAPTURAS, COMBATES, SHINIES, POKÉDEX.
 *
 * Every figure here is derived from real data — the Pokédex registry and the replay
 * log — so they are tabular-nums: four tiles side by side must align on their digits
 * or the row reads as ragged.
 *
 * `variant` is a literal class, never interpolated.
 */
export type StatVariant = "accent" | "fuego" | "shiny" | "choque"

const TONE: Record<StatVariant, string> = {
  accent: "text-rk-accent-ink",
  fuego: "text-rk-fuego-ink",
  shiny: "text-rk-info-ink",
  choque: "text-rk-warn-ink",
}

export interface StatPillProps {
  value: string | number
  label: string
  icon: IconName
  /** accent is the meaning; fuego | shiny | choque are identity hues. */
  variant?: StatVariant
  filled?: boolean
}

export function StatPill({ value, label, icon, variant = "accent", filled = false }: StatPillProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-rk-card border border-rk-line bg-rk-card px-3 py-2.5">
      <div className="flex items-center gap-1.5">
        <Icon name={icon} size={15} fill={filled} className={cn("flex-none", TONE[variant])} />
        <span className="font-rk-display text-[1.375rem] font-extrabold leading-none tabular-nums text-rk-fg">
          {value}
        </span>
      </div>
      <div className="text-[0.75rem] font-semibold text-rk-fg-muted">{label}</div>
    </div>
  )
}
