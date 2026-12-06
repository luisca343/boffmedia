"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { CAPTION } from "@boffmedia/ui"
import { DkFlag } from "@/components/boffmedia/ui/tools/datakit"
import { TnAvatar } from "./TnEntrant"
import type { TnCompetitor } from "./tournaments-util"

export interface TnCrosstableData {
  entrants: TnCompetitor[]
  grid: ({ r: string; s: string } | null)[][]
}

// All-vs-all results matrix. `.tn-cross`
// Raw table markup on purpose (allow-listed for A3): a crosstable is a matrix with sticky
// row and column heads, not a record table, so Table / DkTable do not model it.
export function TnCrosstable({ crosstable, onOpen }: { crosstable: TnCrosstableData; onOpen?: (id: string) => void }) {
  const t = useTranslations("torneos.standings")
  const { entrants, grid } = crosstable
  const bordered = "border border-solid border-line text-center"
  const rowHead = (e: TnCompetitor) => (
    <>
      {e.kind === "team" ? <TnAvatar c={e} size={24} /> : <DkFlag flag={e.flag} code={e.country} name={e.countryName} size={13} />}
      <span className="truncate font-body text-12/[1.2] font-semibold text-txt">{e.name}</span>
    </>
  )
  return (
    <div className="isolate overflow-auto border border-solid border-line bg-panel">
      <table className="border-collapse font-mono">
        <thead>
          <tr>
            <th className={cn(bordered, "bg-base-2")} />
            {entrants.map((e) => (
              <th key={e.id} className={cn(bordered, "bg-base-2 px-1 py-2")} title={e.name}>
                <span className={cn(CAPTION, "text-txt-muted [writing-mode:vertical-rl] [transform:rotate(180deg)]")}>{e.kind === "team" ? e.tag : "#" + e.seed}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entrants.map((e, i) => (
            <tr key={e.id}>
              <th className={cn(bordered, "sticky left-0 z-local-1 bg-base-2")}>
                {onOpen ? (
                  <button type="button" onClick={() => onOpen(e.id)} className="flex min-h-6 min-w-[9.375rem] max-w-[12.5rem] cursor-pointer items-center gap-[0.4375rem] border-0 bg-transparent px-[0.625rem] py-[0.375rem] focus-inset">
                    {rowHead(e)}
                  </button>
                ) : (
                  <span className="flex min-h-6 min-w-[9.375rem] max-w-[12.5rem] items-center gap-[0.4375rem] px-[0.625rem] py-[0.375rem]">
                    {rowHead(e)}
                  </span>
                )}
              </th>
              {entrants.map((f, j) => {
                if (i === j) return <td key={f.id} className={cn(bordered, "bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,var(--line)_4px,var(--line)_5px)] text-txt-dim")}>—</td>
                const g = grid[i][j]
                return (
                  <td
                    key={f.id}
                    title={g ? `${e.name} ${g.s} ${f.name}` : t("pending")}
                    className={cn(
                      bordered,
                      "h-8 w-[2.625rem] font-mono text-10/none font-semibold text-txt-muted",
                      g?.r === "w" && "bg-ok-soft text-ok",
                      g?.r === "l" && "bg-bad-soft text-bad",
                      g?.r === "d" && "bg-warn-soft text-warn",
                    )}
                  >
                    {g ? g.s : ""}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
