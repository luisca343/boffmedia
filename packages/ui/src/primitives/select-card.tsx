import * as React from "react"
import { cn } from "../cn"
import { CheckMark, LeadBar } from "./marks"

export interface SelectCardProps {
  selected?: boolean
  onChange?: (selected: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  /** Leading glyph. */
  icon?: React.ReactNode
  className?: string
}

// Selectable card (board "Barra y marca"): the selected card trades its frame
// for the dim line, lifts to panel-2, and wears a leading accent bar plus a
// trailing check. For a set of independent choices — the alternative to
// FeatureToggle when there's no inline body to reveal.
export function SelectCard({ selected, onChange, title, description, icon, className }: SelectCardProps) {
  return (
    <button
      type="button"
      aria-pressed={!!selected}
      onClick={() => onChange?.(!selected)}
      className={cn(
        "relative flex items-start gap-3 border border-solid p-[0.9375rem] text-left cursor-pointer",
        "transition-[border-color,background] duration-fast ease-std",
        "focus-ring",
        selected ? "border-line-dim bg-panel-2 pl-[1.1875rem]" : "border-line-2 bg-panel hover:border-line-dim",
        className,
      )}
    >
      {selected && <LeadBar />}
      {icon != null && (
        <span className="grid size-[2.375rem] shrink-0 place-items-center border border-solid border-line-2 bg-panel text-txt">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("block font-display text-14 font-bold not-italic uppercase leading-tight tracking-display", selected ? "text-txt" : "text-txt-muted")}>
          {title}
        </span>
        {description != null && (
          <span className="mt-1 block text-13 leading-[1.45] text-txt-dim">{description}</span>
        )}
      </span>
      {selected && <CheckMark />}
    </button>
  )
}
