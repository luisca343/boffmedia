"use client"

import * as React from "react"
import { CAPTION_11 } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { getUsage } from "./_usage"
import { StatesNote, StatesRow, hasStatesPanel, statesCode, type SectionStates, type StatesSize } from "./showcase-states"

// Shared class fragments + specimen wrappers for the Sistema showcase.

export const MONO_LABEL = cn(CAPTION_11, "text-txt-muted")

// Display headings — «voz de la señal»: heavy italic uppercase, matching base.css.
export const DISPLAY = "font-display font-extrabold italic uppercase leading-[0.92] tracking-snug"
export const DISPLAY_EM = "[&_em]:italic [&_em]:text-transparent [&_em]:[-webkit-text-stroke:1.6px_var(--accent)]"
export const HEAD4 = "font-display font-bold uppercase tracking-text leading-[1.05]"

export { GRP_KEY } from "./showcase-nav"
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
// Index link. The current one adds `text-txt bg-panel` and a <LeadBar /> child, the rest `text-txt-muted`.
export const sideLink =
  "relative block font-mono text-12 font-semibold leading-none uppercase tracking-caps no-underline py-[0.625rem] px-[0.875rem] border-l border-solid border-line transition-[color,border-color,background] duration-fast cursor-pointer focus-inset"

// ── specimen wrapper ────────────────────────────────────────────────────────
export function Sample({
  title,
  code,
  note,
  col,
  grid,
  children,
}: {
  title: React.ReactNode
  code?: React.ReactNode
  note?: React.ReactNode
  col?: boolean
  grid?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="border border-solid border-line bg-panel mb-[1.375rem]">
      <div className="flex items-center gap-3 py-[0.625rem] px-4 border-b border-solid border-line bg-panel-2">
        <h3 className={cn(HEAD4, "text-14/[1.05] tracking-caps")}>{title}</h3>
        {code && <code className="ml-auto font-mono text-11 font-medium leading-none text-txt-dim">{code}</code>}
      </div>
      <div
        className={cn(
          "p-4 sm:p-[1.625rem] flex flex-wrap gap-4 items-center",
          col && "flex-col items-stretch flex-nowrap",
          grid && "grid grid-cols-1 sm:grid-cols-2",
        )}
      >
        {children}
      </div>
      {note && (
        <div className="font-body text-13 leading-[1.6] text-txt-muted py-3 px-4 border-t border-dashed border-line [&_code]:font-mono [&_code]:text-12 [&_code]:font-medium [&_code]:text-accent">
          {note}
        </div>
      )}
    </div>
  )
}

export function Section({
  id,
  kicker,
  title,
  lead,
  foundation,
  states,
  statesSize,
  children,
}: {
  id: string
  kicker: string
  title: string
  lead?: React.ReactNode
  /** Tier C (the 7 Bases sections): no states row, usage entry must be null. */
  foundation?: boolean
  /** Required by showcase-index.test.ts on every non-foundation section (optional in TS so a chapter compiles before it is updated). */
  states?: SectionStates
  /** Minimum width of a states cell: sm 9.5rem (default), md 18rem (cards, rows), lg 28rem (heroes, banners). */
  statesSize?: StatesSize
  children: React.ReactNode
}) {
  const usage = getUsage(id)
  const note = foundation ? null : StatesNote({ states })
  const para = "text-txt-muted max-w-[66ch] text-15 [&_code]:font-mono [&_code]:text-13 [&_code]:text-accent"
  // A usage entry with an empty text prints nothing: the lead already says it all.
  const usageText = usage?.text.trim() ? usage.text : null
  const second = usageText || note
  return (
    <section id={id} className="mb-[4.625rem] scroll-mt-[120px]">
      <span className={MONO_LABEL}>{kicker}</span>
      <h2 tabIndex={-1} className={cn(DISPLAY, "text-[clamp(1.875rem,8vw,2.625rem)]/[0.92] mt-[0.625rem] mb-2 focus:outline-none")}>
        {title}
      </h2>
      {lead && <p className={cn(para, second ? "mb-2" : "mb-7")}>{lead}</p>}
      {second && (
        <p data-usage={usageText ? "" : undefined} className={cn(para, "mb-7")}>
          {usageText}
          {usageText && note ? " " : null}
          {note}
        </p>
      )}
      {children}
      {!foundation && hasStatesPanel(states) && (
        <Sample title="Estados" code={statesCode(states)}>
          <StatesRow cells={states} size={statesSize} />
        </Sample>
      )}
    </section>
  )
}
