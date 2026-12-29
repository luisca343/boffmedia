import * as React from "react"
import { cn } from "../cn"
import { LeadBar } from "./marks"

export interface PackListItemProps {
  /** Leading media — a glyph (`<Icon/>`) or pack art. Wrapped in a fixed square. */
  media?: React.ReactNode
  name: React.ReactNode
  /** One quiet line under the name — game, last change. */
  meta?: React.ReactNode
  /** State glyphs at the end of the row — access, unpublished. Each one carries
   *  its own accessible name. */
  trailing?: React.ReactNode
  selected?: boolean
  onClick?: () => void
  className?: string
}

// Admin pack-list row: flat, two lines, hairline below. Selection is the accent
// lead bar over a panel-2 fill; state is said with trailing glyphs, not pills.
export function PackListItem({ media, name, meta, trailing, selected, onClick, className }: PackListItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!selected}
      className={cn(
        "relative flex w-full cursor-pointer items-center gap-3 border-b border-solid border-line px-4 py-[0.6875rem] text-left",
        "transition-[background] duration-fast ease-std focus-inset",
        selected ? "bg-panel-2" : "hover:bg-panel",
        className,
      )}
    >
      {selected && <LeadBar />}
      {media != null && (
        <span className="grid size-9 shrink-0 place-items-center overflow-hidden bg-panel-2 text-txt-muted">{media}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-14 font-semibold leading-[1.4] text-txt">{name}</span>
        {meta != null && <span className="block truncate text-13 leading-[1.4] text-txt-dim">{meta}</span>}
      </span>
      {trailing != null && <span className="flex shrink-0 items-center gap-2">{trailing}</span>}
    </button>
  )
}
