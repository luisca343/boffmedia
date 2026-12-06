"use client"

import * as React from "react"
import { CAPTION } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { CHAPTERS } from "./showcase-data"
import { sectionHref } from "./showcase-nav"

// The pieces a Section prints from its `states` prop: the cells of the "Estados" panel (the Section
// wraps them in a Sample) and the closing sentence for a section without cells.

export type StateName =
  | "interactive"
  | "default"
  | "selected"
  | "checked"
  | "current"
  | "open"
  | "disabled"
  | "loading"
  | "error"
  | "empty"

export interface StateCell {
  state: StateName
  /** Overrides STATE_LABEL[state]; Spanish, sentence case. */
  label?: string
  /** The real component with real props (disabled, loading, selected…). One control per cell. */
  children: React.ReactNode
}

export type StatesNone =
  | { none: "solo-lectura" } // no interactive or data state exists: prints nothing
  | { none: "compuesto"; see: string } // states live in another section; `see` = its id
  | { none: "maqueta" } // a captioned composition mock-up, not a component
  | { none: "animacion" } // motion specimen: prints nothing

export type SectionStates = StateCell[] | StatesNone

export const STATE_LABEL: Record<StateName, string> = {
  interactive: "Interactivo",
  default: "Reposo",
  selected: "Seleccionado",
  checked: "Marcado",
  current: "Actual",
  open: "Abierto",
  disabled: "Desactivado",
  loading: "Cargando",
  error: "Error",
  empty: "Vacío",
}

/** The one live cell: the real control, which answers to hover and Tab in the page. */
const INTERACTIVE_HINT = "Pasa el cursor o pulsa Tab"

export function sectionLabel(id: string): string {
  for (const c of CHAPTERS) {
    const s = c.sections.find((x) => x.id === id)
    if (s) return s.label
  }
  return id
}

/** The panel is printed only for two or more cells. */
export function hasStatesPanel(states: SectionStates | undefined): states is StateCell[] {
  return Array.isArray(states) && states.length >= 2
}

/** `code` of the panel's Sample: the states other than the live and the resting one. */
export function statesCode(cells: StateCell[]): string {
  return cells
    .filter((c) => c.state !== "interactive" && c.state !== "default")
    .map((c) => c.state)
    .join(" · ")
}

/** The sentence a `compuesto` or `maqueta` section appends to its lead; null for the rest. */
export function StatesNote({ states }: { states: SectionStates | undefined }) {
  if (!states || Array.isArray(states)) return null
  if (states.none === "compuesto") {
    return (
      <>
        Sus estados están en{" "}
        <a href={sectionHref(states.see)} className="text-txt underline underline-offset-2 hover:text-accent focus-ring">
          {sectionLabel(states.see)}
        </a>
        .
      </>
    )
  }
  if (states.none === "maqueta") return <>Es una maqueta de composición, no un componente.</>
  return null
}

/** Minimum cell width: sm 9.5rem (small controls), md 18rem (cards, rows), lg 28rem (heroes, banners).
 *  `min(…, 100%)` keeps a cell inside a narrow container. Written in full so Tailwind sees each class. */
export type StatesSize = "sm" | "md" | "lg"
const STATES_GRID: Record<StatesSize, string> = {
  sm: "grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))]",
  md: "grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))]",
  lg: "grid-cols-[repeat(auto-fill,minmax(min(28rem,100%),1fr))]",
}

/** The cells, as the body of the "Estados" Sample: no box of their own, the Sample is the panel. */
export function StatesRow({ cells, size = "sm" }: { cells: StateCell[]; size?: StatesSize }) {
  return (
    <div role="group" aria-label="Estados" data-states-row className={cn("grid w-full gap-6", STATES_GRID[size])}>
      {cells.map((cell, i) => {
        const label = cell.label ?? STATE_LABEL[cell.state]
        const live = cell.state === "interactive"
        return (
          <figure
            key={`${cell.state}-${i}`}
            role="group"
            aria-label={label + (live ? ": " + INTERACTIVE_HINT : "")}
            aria-busy={cell.state === "loading" || undefined}
            data-states-probe={live ? "" : undefined}
            className="m-0 grid min-w-0 content-start gap-3"
          >
            {/* overflow-x-auto makes overflow-y compute to auto too (CSS), so the 8px padding with a matching
                negative margin keeps focus rings (2px + 3px offset) and shadows inside the scroll box. */}
            <div className="-m-2 min-w-0 max-w-full overflow-x-auto p-2">
              {/* An lg specimen (hero, tool bar, editor) never renders narrower than a phone content column:
                  below that the cell scrolls sideways instead of squeezing the component. */}
              {size === "lg" ? <div className="min-w-[21.5rem]">{cell.children}</div> : cell.children}
            </div>
            <figcaption className={cn(CAPTION, "grid gap-1 text-txt-muted")}>
              {label}
              {live && <span className="text-txt-dim">{INTERACTIVE_HINT}</span>}
            </figcaption>
          </figure>
        )
      })}
    </div>
  )
}
