"use client"
import Link from "next/link"
import type { MouseEvent } from "react"
import { ChevronRightIcon } from "@boffmedia/ui"

export type RefListItem = {
  key: string
  title: string
  /** Secondary name (the move's English name), mono, optional. */
  alias?: string
  desc?: string
  count: number
  href: string
}

// Reference list shared by Moves and Abilities: name, one-line effect, and how many Pokémon
// have it as a plain number (it is a fact, not a signal, so it gets no coloured bar).
// From `xl` the detail pane sits beside the list, so a click selects in place; below that the
// pane would be hundreds of rows away, so the row is a real link to the detail page.
const WIDE = "(min-width: 1280px)"

export function RefList({
  items,
  activeKey,
  onSelect,
  countLabel,
  label,
}: {
  items: RefListItem[]
  activeKey: string | null
  onSelect: (key: string) => void
  countLabel: string
  label: string
}) {
  const click = (key: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    if (window.matchMedia(WIDE).matches) {
      e.preventDefault()
      onSelect(key)
    }
  }

  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col divide-y divide-white/[0.05] border-y border-white/[0.06] p-0">
      {items.map((item) => {
        const active = activeKey === item.key
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={click(item.key)}
              aria-current={active ? "true" : undefined}
              className={`group relative grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 py-3 pl-3 pr-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pk-primary-300 ${
                active ? "xl:bg-pk-primary-400/[0.07]" : "hover:bg-white/[0.03]"
              }`}
            >
              {active && <span aria-hidden="true" className="absolute inset-y-1 left-0 hidden w-[3px] rounded-full bg-pk-primary-400 xl:block" />}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate text-[0.9375rem] font-semibold text-pk-surface-50">{item.title}</span>
                  {item.alias && item.alias !== item.title && (
                    <span className="hidden truncate font-pk-mono text-[0.6875rem] text-pk-surface-500 sm:inline">{item.alias}</span>
                  )}
                </span>
                {item.desc && <span className="truncate text-[0.8125rem] text-pk-surface-400">{item.desc}</span>}
              </span>
              <span className="text-right font-pk-mono text-[0.8125rem] tabular-nums text-pk-surface-200" title={countLabel}>
                {item.count}
                <span className="sr-only"> {countLabel}</span>
              </span>
              <ChevronRightIcon aria-hidden="true" className="h-4 w-4 text-pk-surface-500 transition-transform group-hover:translate-x-0.5 xl:hidden" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
