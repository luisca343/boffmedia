"use client"

import * as React from "react"
import { useNsT } from "../i18n"
import { cn } from "../cn"
import { CAPTION, CAPTION_11, Chip, Icon, Popover } from "../primitives"
import { DkFlag } from "./DkFlag"

// Datakit extras: round stepper and country multi-filter.
// The toast hook that lived here is gone: call `toast()` from the primitives.

export interface DkStep {
  value: string
  label: React.ReactNode
  status?: "done" | "live" | "pending"
}
export function DkStepper({ steps, value, onChange }: { steps: DkStep[]; value: string; onChange: (v: string) => void }) {
  const t = useNsT("common.dkExtras")
  return (
    <div role="group" aria-label={t("roundsAria")} className="flex gap-1 overflow-x-auto p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {steps.map((s) => {
        const on = value === s.value
        const st = s.status || "pending"
        return (
          <Chip key={s.value} size="sm" selected={on} onClick={() => onChange(s.value)} className={cn("flex-none", st === "pending" && !on && "text-txt-dim")}>
            {st === "live" && <i aria-hidden className="size-1.5 rounded-full bg-accent animate-[bm-blink_1.4s_ease-in-out_infinite] motion-reduce:animate-none" />}
            {st === "done" && <Icon name="check" size={12} className="text-txt-dim" aria-hidden />}
            {s.label}
          </Chip>
        )
      })}
    </div>
  )
}

export interface DkCountryOption {
  code: string
  flag?: string
  name: string
  n: number
}
export function DkCountryFilter({ options, value, onChange, resultCount, noun }: { options: DkCountryOption[]; value: string[]; onChange: (v: string[]) => void; resultCount?: number; noun?: string }) {
  const t = useNsT("common.dkExtras")
  const [pq, setPq] = React.useState("")
  const sel = value || []
  const selSet = React.useMemo(() => new Set(sel), [sel])
  const byCode = React.useMemo(() => new Map(options.map((c) => [c.code, c])), [options])
  const toggle = (code: string) => onChange(selSet.has(code) ? sel.filter((c) => c !== code) : sel.concat([code]))
  const clear = () => onChange([])
  const filtered = React.useMemo(() => {
    const q = pq.trim().toLowerCase()
    return q ? options.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) : options
  }, [options, pq])
  const label = sel.length === 0 ? t("allCountries") : sel.length === 1 ? byCode.get(sel[0])?.name || sel[0] : t("countriesCount", { count: sel.length })

  const panel = (
    <>
      {/* The input drops its own outline, so the row shows focus: rule and icon turn accent. */}
      <div className="flex items-center gap-2 border-b border-solid border-line px-3 py-2.5 text-txt-dim focus-within:border-accent focus-within:text-accent-bright">
        <Icon name="search" size={14} />
        <input value={pq} onChange={(e) => setPq(e.target.value)} placeholder={t("searchCountryPh")} aria-label={t("searchCountryPh")} autoFocus className="min-w-0 flex-1 border-0 bg-transparent font-body text-12/none text-txt outline-none" />
      </div>
      <div className={cn("flex items-center justify-between border-b border-solid border-line px-3 py-2 text-txt-dim", CAPTION)}>
        <span>{sel.length ? t("selectedCount", { count: sel.length }) : t("allCountries")}</span>
        {sel.length > 0 && (
          <button type="button" onClick={clear} className={cn(CAPTION, "inline-flex min-h-6 items-center border-0 bg-transparent px-1 text-accent-bright focus-ring")}>
            {t("clear")}
          </button>
        )}
      </div>
      <div className="grid max-h-[17.5rem] grid-cols-2 gap-0.5 overflow-y-auto p-1.5">
        {filtered.map((c) => {
          const on = selSet.has(c.code)
          return (
            <button key={c.code} type="button" onClick={() => toggle(c.code)} aria-pressed={on} className={cn("flex min-w-0 items-center gap-2 border-0 bg-transparent px-2 py-[0.4375rem] text-left font-body text-12/[1.2] text-txt focus-inset", on ? "bg-accent-soft" : "hover:bg-panel-2")}>
              <span aria-hidden="true" className={cn("grid size-[0.9375rem] flex-none place-items-center border border-solid text-accent-bright", on ? "border-accent bg-accent-soft" : "border-line-2")}>{on ? <Icon name="check" size={11} /> : null}</span>
              <DkFlag flag={c.flag} code={c.code} name={c.name} size={14} />
              <span className="min-w-0 flex-1 truncate">{c.name}</span>
              <span className="font-mono text-10/none text-txt-dim">{c.n}</span>
            </button>
          )
        })}
        {filtered.length === 0 && <span className="col-span-2 p-3.5 font-mono text-12/[1.4] text-txt-dim">{t("noMatchesFor", { query: pq })}</span>}
      </div>
    </>
  )

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Popover
        aria-label={t("filterByCountry")}
        align="start"
        className="w-[min(26.875rem,86vw)] p-0"
        trigger={
          <button
            type="button"
            className={cn(
              "group inline-flex h-control-sm items-center gap-2 border border-solid border-line-2 bg-base px-[0.6875rem] cut-tag cut-tag-edge chamfer-8 [--cut-line:var(--line-2)] transition-[color,border-color] duration-fast ease-std focus-edge",
              CAPTION_11,
              sel.length ? "border-accent-line [--cut-line:var(--accent-line)] text-accent-bright" : "text-txt-muted",
            )}
          >
            <Icon name="globe" size={14} />
            <span>{label}</span>
            {sel.length > 1 && <span className={cn(CAPTION, "bg-accent-soft px-[0.3125rem] py-0.5 text-accent-bright")}>{sel.length}</span>}
            <Icon name="chevron" size={13} className="transition-transform duration-fast group-aria-expanded:rotate-180" />
          </button>
        }
      >
        {panel}
      </Popover>

      {sel.length > 0 && (
        <div className="flex flex-wrap items-center gap-[0.3125rem]">
          {sel.map((code) => {
            const c = byCode.get(code)
            return (
              <button
                key={code}
                type="button"
                onClick={() => toggle(code)}
                aria-label={t("removeCountry", { name: c ? c.name : code })}
                className={cn("inline-flex h-6 items-center gap-[0.3125rem] border border-solid border-accent-line bg-accent-soft px-2 text-accent-bright cut-tag cut-tag-edge chamfer-4 [--cut-line:var(--accent-line)] focus-edge", CAPTION)}
              >
                <DkFlag flag={c?.flag} code={code} name={c?.name || code} size={12} />
                <span>{code}</span>
                <Icon name="x" size={10} />
              </button>
            )
          })}
          <button type="button" onClick={clear} className={cn(CAPTION, "inline-flex min-h-6 items-center border-0 bg-transparent px-1 text-txt-dim hover:text-txt focus-ring")}>
            {t("clear")}
          </button>
        </div>
      )}

      {sel.length > 0 && resultCount != null && (
        <span className="font-mono text-11/none text-txt-dim [&_b]:text-txt">
          <b>{resultCount}</b> {noun ?? t("defaultNoun")}
        </span>
      )}
    </div>
  )
}
