import * as React from "react"
import { cn } from "../cn"
import { SearchInput, type SearchInputProps } from "./search-input"

export interface ToolSearchProps extends SearchInputProps {
  /** Press `/` anywhere outside a text field to focus this search. Off by
   *  default: a page with several searches should opt in to exactly one. */
  shortcut?: boolean
}

/**
 * The one search field for tools. A thin layer over `SearchInput` — same props,
 * same clear button, same Escape behaviour — adding only the `/` focus
 * shortcut. Migrating a `DkSearch` or `MhSearch` call site is a rename: the
 * props are a superset of theirs.
 */
export function ToolSearch({ shortcut = false, className, ...rest }: ToolSearchProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!shortcut) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      const input = wrapRef.current?.querySelector("input")
      if (input) {
        e.preventDefault()
        input.focus()
        input.select()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [shortcut])

  return (
    <div ref={wrapRef} className={cn("min-w-0", className)}>
      <SearchInput {...rest} />
    </div>
  )
}

export interface ToolFilterRowProps {
  /** Accessible name for the group, e.g. "Filters". */
  label: string
  children: React.ReactNode
  className?: string
}

/**
 * A row of filter controls (chips, a segmented control, selects). Wraps onto
 * extra lines on narrow screens rather than scrolling sideways, because a
 * horizontally scrolled filter row hides the controls that do not fit.
 */
export function ToolFilterRow({ label, children, className }: ToolFilterRowProps) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
    </div>
  )
}
