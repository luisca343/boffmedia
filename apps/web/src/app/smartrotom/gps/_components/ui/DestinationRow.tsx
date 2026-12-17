import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * One destination in the list (design 81): an icon disc, the name and, only when the network has
 * one, the road. 81 px, lavender when selected; `aria-pressed` carries the selection.
 */
export function GpDestinationRow({
  name,
  meta,
  icon,
  selected,
  onSelect,
  className,
}: {
  name: string
  meta?: string
  icon?: React.ReactNode
  selected: boolean
  onSelect: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex min-h-[81px] w-full items-center gap-4 rounded-[18px] border-2 border-solid border-transparent px-3 text-left text-gp-ink hover:bg-gp-ink/5",
        selected && "border-transparent bg-[#EDE7FB] text-gp-route-dk",
        className,
      )}
    >
      {icon ? (
        <span
          aria-hidden
          className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", selected ? "bg-gp-route text-white" : "bg-[#E4F1EC] text-gp-ink")}
        >
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[1.0625rem] font-bold leading-tight [overflow-wrap:anywhere]">{name}</span>
        {meta ? <span className="truncate text-[0.875rem] text-gp-ink/70">{meta}</span> : null}
      </span>
    </button>
  )
}
