"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus"
import { DOMAINS, DOMAIN_META, JOBS, chapterHref, jobTarget } from "./showcase-data"
import { HEAD4, MONO_LABEL } from "./showcase-shared"

const CAPTION_ID = "sr-matriz-caption"
// Short code of a system: its token namespace without the wildcard ("sb-*" → "sb").
const code = (name: string) => (DOMAIN_META[name]?.ns ?? name).replace(/-\*$/, "")

/**
 * Jobs × systems, read from JOBS, DOMAINS and COVERAGE — no number is written down.
 * A mark links to the specimen; a dash says why the kit has none.
 */
export function JobMatrix() {
  return (
    <div className="grid gap-3">
      <div
        role="region"
        aria-labelledby={CAPTION_ID}
        tabIndex={0}
        className={cn("min-w-0 overflow-x-auto border border-solid border-sr-line bg-sr-panel", SR_FOCUS_RING)}
      >
        <table className="w-full min-w-[56.875rem] border-separate border-spacing-0 text-left">
          <caption id={CAPTION_ID} className="border-b border-solid border-sr-line bg-sr-panel-2 px-4 py-3 text-left">
            <span className={cn(HEAD4, "block text-[0.875rem] tracking-[0.08em] text-sr-txt")}>Trabajos por sistema</span>
            <span className="mt-1 block max-w-[62ch] font-body text-[0.8125rem] font-normal normal-case leading-[1.5] tracking-normal text-sr-txt-muted">
              Cada fila es un trabajo; cada columna, un sistema. Un rombo lleva al espécimen y un guion indica que el kit no tiene
              componente para ese trabajo.
            </span>
          </caption>
          <thead>
            <tr>
              <td className="sticky left-0 z-[2] w-32 min-w-[8rem] border-b border-solid border-sr-line bg-sr-panel" />
              {DOMAINS.map((d) => (
                <th
                  key={d.name}
                  scope="col"
                  title={d.name}
                  className={cn(MONO_LABEL, "min-w-[3.25rem] border-b border-l border-solid border-sr-line px-1 py-2 text-center text-sr-txt")}
                >
                  <span aria-hidden>{code(d.name)}</span>
                  <span className="sr-only">{d.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {JOBS.map((job) => (
              <tr key={job.id}>
                <th
                  scope="row"
                  className="sticky left-0 z-[1] w-32 min-w-[8rem] max-w-[8rem] border-b border-solid border-sr-line bg-sr-panel px-3 py-1.5 text-left font-body text-[0.8125rem] font-semibold leading-[1.2] text-sr-txt"
                >
                  {job.label}
                </th>
                {DOMAINS.map((d) => {
                  const app = d.chapters[0].app
                  const target = jobTarget(app, job.id)
                  const name = `${job.label} en ${d.name}`
                  return (
                    <td key={d.name} className="border-b border-l border-solid border-sr-line p-0 text-center">
                      {"gap" in target ? (
                        <span title={target.gap} className="flex min-h-8 items-center justify-center font-mono text-[0.6875rem] text-sr-txt-dim">
                          <span aria-hidden>—</span>
                          <span className="sr-only">Sin componente: {target.gap}</span>
                        </span>
                      ) : (
                        <Link
                          href={chapterHref(target.chapter, target.anchor)}
                          scroll={false}
                          title={name}
                          className={cn(
                            "flex min-h-8 min-w-6 items-center justify-center transition-[background] duration-[140ms] hover:bg-sr-panel-2",
                            SR_FOCUS_RING,
                          )}
                        >
                          <i aria-hidden className="h-[0.4375rem] w-[0.4375rem] rotate-45 bg-sr-accent" />
                          <span className="sr-only">{name}</span>
                        </Link>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="max-w-none px-4 font-mono text-[0.6875rem] leading-[1.7] text-sr-txt-dim">
        {DOMAINS.map((d, i) => (
          <React.Fragment key={d.name}>
            {i > 0 ? " · " : null}
            <b className="font-semibold text-sr-txt-muted">{code(d.name)}</b> {d.name}
          </React.Fragment>
        ))}
      </p>
    </div>
  )
}
