import * as React from "react"
import { cn } from "../cn"
import { Icon } from "./icon"
import { CheckMark, LeadBar } from "./marks"

export interface PackListItemProps {
  /** Leading media — a glyph (`<Icon/>`) or pack art. Wrapped in a fixed seal box. */
  media?: React.ReactNode
  name: React.ReactNode
  slug?: React.ReactNode
  /** Optional 2-line summary under the header. */
  summary?: React.ReactNode
  /** Footer pills — access + gameType + status. */
  badges?: React.ReactNode
  /** Right-aligned mono count in the footer. */
  count?: React.ReactNode
  selected?: boolean
  onClick?: () => void
  className?: string
}

// Admin pack-list rail item. Selection is the bar-and-mark grammar: dim frame,
// panel-2 fill, 4px accent lead bar and a trailing check. Never a clipped
// corner, so the name is free to wrap without being sheared.
export function PackListItem({
  media,
  name,
  slug,
  summary,
  badges,
  count,
  selected,
  onClick,
  className,
}: PackListItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!selected}
      className={cn(
        "relative block w-full text-left cursor-pointer border border-solid py-3 pr-3.5",
        "transition-[border-color,background] duration-fast ease-std",
        "focus-ring",
        selected
          ? "border-line-dim bg-panel-2 pl-[1.125rem]"
          : "border-line-2 bg-panel pl-3.5 hover:border-line-dim hover:bg-panel-2",
        className,
      )}
    >
      {selected && <LeadBar />}
      <span className="flex items-start gap-[0.6875rem]">
        {media != null && (
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden border border-solid border-line-2 bg-panel text-accent">
            {media}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-start gap-2">
            <span className="min-w-0 flex-1 font-display text-15 font-bold not-italic uppercase leading-[1.05] tracking-display text-txt">
              {name}
            </span>
            {selected ? (
              <CheckMark />
            ) : (
              <Icon name="chevronRight" size={14} className="mt-0.5 shrink-0 text-txt-dim" />
            )}
          </span>
          {slug != null && (
            <span className="mt-[3px] block font-mono text-10 tracking-text text-txt-dim">{slug}</span>
          )}
        </span>
      </span>

      {summary != null && (
        <span className="mt-2 line-clamp-2 block text-13 leading-[1.4] text-txt-muted">{summary}</span>
      )}

      {(badges != null || count != null) && (
        <span className="mt-[0.6875rem] flex flex-wrap items-center gap-1.5 border-t border-solid border-line pt-2.5">
          {badges}
          {count != null && <span className="ml-auto font-mono text-10 text-txt-dim">{count}</span>}
        </span>
      )}
    </button>
  )
}
