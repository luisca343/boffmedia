import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { Icon } from "./icon"

// `.cut-tag` + its `-edge` stroke, not the inline polygon this replaced: that
// polygon WAS `.cut-tag` at the default 8px, but written as a style prop it was
// invisible to the sweep that added the chamfer strokes, so every chip carried
// the corner with nothing drawing its diagonal.
const BASE = cn(
  "inline-flex items-center gap-2 whitespace-nowrap border border-solid px-3 py-[0.4375rem]",
  "font-mono text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.1em]",
  "cut-tag cut-tag-edge",
  "transition-[color,border-color,background] duration-[140ms]",
)

// The `.cut-tag` clip takes a CSS outline away with the corner, so keyboard
// focus is drawn the way Input draws it: the border and the chamfer stroke
// both switch to the accent.
const FOCUS = "outline-none focus-visible:border-accent focus-visible:[--cut-line:var(--accent)] focus-visible:text-txt"

export interface ChipProps {
  children: React.ReactNode
  on?: boolean
  onRemove?: () => void
  onClick?: () => void
  href?: string
  className?: string
}

export function Chip({ children, on, onRemove, onClick, href, className }: ChipProps) {
  const t = useT()
  // --cut-line mirrors the border colour: `.cut-tag-edge` paints the diagonal
  // itself and cannot read a `border-*` utility.
  const tone = on
    ? "border-accent-line [--cut-line:var(--accent-line)] bg-accent-soft text-accent"
    : "border-line-2 [--cut-line:var(--line-2)] text-txt-muted"

  if (onRemove) {
    return (
      <span className={cn(BASE, "pr-[0.4375rem] has-[:focus-visible]:border-accent has-[:focus-visible]:[--cut-line:var(--accent)]", tone, className)}>
        {children}
        <button
          type="button"
          aria-label={typeof children === "string" ? t("removeItem", { label: children }) : t("removeFilter")}
          onClick={onRemove}
          className="grid place-items-center w-[1.125rem] h-[1.125rem] ml-[2px] p-0 border-0 bg-transparent text-inherit opacity-55 cursor-pointer transition-[opacity,color] duration-[140ms] hover:opacity-100 outline-none focus-visible:opacity-100 focus-visible:text-accent-bright"
        >
          <Icon name="x" size={11} />
        </button>
      </span>
    )
  }

  const interactive = "hover:text-txt hover:border-line-2 hover:bg-panel-2 cursor-pointer"

  if (href) {
    return (
      <a href={href} onClick={onClick} className={cn(BASE, tone, !on && interactive, FOCUS, className)}>
        {children}
      </a>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn(BASE, tone, !on && interactive, FOCUS, className)}>
        {children}
      </button>
    )
  }
  return (
    <span className={cn(BASE, tone, className)}>
      {children}
    </span>
  )
}
