"use client"

import * as React from "react"
import { cn } from "../cn"
import { CAPTION } from "../primitives"

export interface DkBracketRound<M = unknown> {
  phase: React.ReactNode
  matches: M[]
}

// Shared elimination-bracket layout (columns of matches). The caller supplies a
// `renderMatch` for the seat/score chrome. Mirrors `.dk-bracket`.
export function DkBracket<M>({ rounds, renderMatch }: { rounds: DkBracketRound<M>[]; renderMatch: (m: M, ri: number, mi: number) => React.ReactNode }) {
  if (!rounds || !rounds.length) return null
  return (
    <div className="flex items-stretch gap-[1.875rem] overflow-x-auto pb-2.5">
      {rounds.map((rd, ri) => (
        <div key={ri} className="flex w-[15.625rem] flex-none flex-col">
          <div className={cn("pb-2.5 pl-0.5 text-txt-dim", CAPTION)}>{rd.phase}</div>
          <div className="flex flex-1 flex-col justify-around gap-3.5">
            {rd.matches.map((m, mi) => (
              <div key={mi}>{renderMatch(m, ri, mi)}</div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
