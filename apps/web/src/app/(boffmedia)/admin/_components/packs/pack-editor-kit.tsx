"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { DISPLAY_VOICE, Icon, type IconName } from "@boffmedia/ui"

/** The layout the pack and version forms share. */

/** Title on top, one scroller in the middle and the actions always in sight. */
export function EditorFrame({
  title,
  lead,
  steps,
  footer,
  children,
  fixed,
}: {
  title: React.ReactNode
  lead?: React.ReactNode
  /** An `EditorSteps`. */
  steps?: React.ReactNode
  footer: React.ReactNode
  children: React.ReactNode
  /** The step scrolls its own panes, so the body must not scroll too. */
  fixed?: boolean
}) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <header className="shrink-0 pb-4">
        <h2 className={cn(DISPLAY_VOICE, "text-24 normal-case not-italic md:text-28")}>{title}</h2>
        {lead && <p className="mt-1.5 max-w-[74ch] font-body text-14 leading-[1.45] text-txt-muted">{lead}</p>}
      </header>
      {steps}
      <div
        className={cn(
          "min-h-0 flex-1 pt-5",
          !steps && "border-t border-solid border-line",
          fixed ? "flex flex-col pb-3" : "bm-scroll overflow-auto pb-6 pr-1",
        )}
      >
        {children}
      </div>
      {/* Reaches the edges of the pane it sits in. Sticky because on a phone the
          whole pane scrolls instead of the body. */}
      <div className="sticky -bottom-7 z-sticky -mx-7 -mb-7 flex shrink-0 items-center gap-2 border-t border-solid border-line bg-panel px-7 py-3 max-md:-mx-4 max-md:px-4">
        {footer}
      </div>
    </div>
  )
}

/** Where a wizard stands. A phone only has room for the name of the current step. */
export function EditorSteps<S extends string>({
  steps,
  step,
  onGo,
  reachable,
  label,
  position,
}: {
  steps: readonly S[]
  step: S
  onGo: (next: S) => void
  /** How far the form is currently valid — steps beyond it are not clickable. */
  reachable: number
  /** next-intl cannot narrow a generic `step.${S}` key, so the caller resolves
   *  the label for its own step set. */
  label: (s: S) => string
  /** "Step 2 of 6", said by the caller for the same reason. */
  position: React.ReactNode
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-4 border-b border-solid border-line">
      <ol className="m-0 flex min-w-0 list-none items-center gap-1 p-0">
        {steps.map((s, i) => {
          const current = s === step
          const done = i < steps.indexOf(step) && i < reachable
          return (
            <li key={s}>
              <button
                type="button"
                disabled={i > reachable}
                aria-current={current ? "step" : undefined}
                onClick={() => onGo(s)}
                className={cn(
                  "-mb-px flex min-h-11 items-center gap-1.5 border-b-2 border-solid px-3 font-body text-14 transition-colors duration-fast focus-inset disabled:cursor-not-allowed disabled:opacity-disabled",
                  current
                    ? "border-accent font-semibold text-txt"
                    : "border-transparent font-medium text-txt-muted enabled:hover:text-txt",
                )}
              >
                {done ? <Icon name="check" size={14} className="text-ok" aria-hidden /> : <span className="tabular-nums">{i + 1}</span>}
                <span className={cn(!current && "max-md:sr-only")}>{label(s)}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <span className="shrink-0 font-body text-13 text-txt-dim max-md:hidden">{position}</span>
    </div>
  )
}

/** A stack of `EditorGroup`s. */
export function EditorGroups({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-7">{children}</div>
}

/** Fields that belong together: a name, a line on what they are for, a rule above. */
export function EditorGroup({
  title,
  lead,
  aside,
  children,
}: {
  title: React.ReactNode
  lead?: React.ReactNode
  /** The group's own action, beside its title. */
  aside?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <section className="border-t border-solid border-line pt-6 first:border-t-0 first:pt-0">
      <div className={cn("flex flex-wrap items-start justify-between gap-x-6 gap-y-3", children && "mb-4")}>
        <div className="min-w-0 flex-[1_1_20rem]">
          <h3 className="font-display text-18 font-bold normal-case not-italic leading-tight text-txt">{title}</h3>
          {lead && <p className="mt-1 max-w-[80ch] font-body text-14 leading-[1.45] text-txt-muted">{lead}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** One choice of a radio group that needs a sentence to be understood. */
export function EditorOption({
  icon,
  title,
  lead,
  selected,
  onSelect,
}: {
  icon: IconName
  title: React.ReactNode
  lead: React.ReactNode
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex items-start gap-3 border border-solid p-3.5 text-left transition-colors duration-fast focus-edge",
        selected ? "border-accent bg-accent-soft" : "border-line-2 hover:bg-panel",
      )}
    >
      <Icon name={icon} size={18} className={cn("mt-px shrink-0", selected ? "text-accent" : "text-txt-muted")} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-body text-14 font-semibold leading-snug text-txt">{title}</span>
        <span className="mt-0.5 block font-body text-13 leading-[1.4] text-txt-muted">{lead}</span>
      </span>
      {selected && <Icon name="check" size={16} className="mt-px shrink-0 text-accent" aria-hidden />}
    </button>
  )
}

/** The file a hidden input last picked, on one line. */
export function PickedFile({ name, empty }: { name?: string; empty: string }) {
  return (
    <p className={cn("truncate py-1.5 font-body text-14", name ? "text-txt" : "text-txt-dim")} title={name || undefined}>
      {name || empty}
    </p>
  )
}

/** Facts of a review: name on the left, value on the right, ruled between. */
export function EditorFacts({ rows }: { rows: [label: React.ReactNode, value: React.ReactNode][] }) {
  return (
    <dl className="m-0">
      {rows.map(([label, value], i) => (
        <div key={i} className="flex items-baseline gap-4 border-b border-solid border-line py-2.5 font-body text-14">
          <dt className="w-44 shrink-0 text-txt-muted max-md:w-32">{label}</dt>
          <dd className="m-0 min-w-0 flex-1 text-txt [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
