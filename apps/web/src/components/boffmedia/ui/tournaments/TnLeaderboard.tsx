"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"
import { DkFlag, DkPin } from "@/components/boffmedia/ui/tools/datakit"
import { TnAvatar, TnName } from "./TnEntrant"
import type { TnCompetitor } from "./tournaments-util"

export interface TnLbEntry {
  rank: number
  author: TnCompetitor
  score: number
  meta: string
  unit: string
  tag?: string
  verified?: boolean
}
export interface TnLb {
  metric: "score" | "time"
  unit?: string
  entries: TnLbEntry[]
}

// Free-for-all leaderboard (builds, timed runs, speedruns). `.tn-lb`
export function TnLeaderboard({ lb, onOpen, pinned, onPin, query }: { lb: TnLb; onOpen?: (id: string) => void; pinned?: string | null; onPin?: (id: string) => void; query?: string }) {
  const t = useTranslations("common.tournaments")
  const peak = Math.max(...lb.entries.map((e) => e.score), 1)
  const low = Math.min(...lb.entries.map((e) => e.score))
  const q = (query || "").trim().toLowerCase()
  const rows = q ? lb.entries.filter((e) => e.author.name.toLowerCase().includes(q) || (e.tag || "").toLowerCase().includes(q)) : lb.entries
  return (
    <div className="grid gap-1.5">
      {rows.map((e) => {
        const frac = lb.metric === "time" ? low / e.score : e.score / peak
        const top = e.rank <= 3
        const edge = e.rank === 1 ? "#ffcb45" : e.rank === 2 ? "#c7ccd6" : e.rank === 3 ? "#cd8348" : undefined
        return (
          <div
            key={e.author.id}
            style={edge ? { borderLeftColor: edge } : undefined}
            className={cn(
              "grid grid-cols-[3rem_minmax(0,1.4fr)_minmax(5rem,2fr)_auto_auto] items-center gap-3 border border-solid border-line border-l-[3px] border-l-line-2 bg-panel px-[0.875rem] py-[0.5625rem] max-[720px]:grid-cols-[2.125rem_1fr_auto]",
              e.rank === 1 && "bg-[color-mix(in_srgb,var(--warn)_6%,var(--panel))]",
              pinned === e.author.id && "!bg-[color-mix(in_srgb,var(--warn)_7%,transparent)]",
            )}
          >
            <span className={cn("inline-flex items-center gap-1.5 font-mono text-15/none font-extrabold", top ? "text-warn" : "text-txt-muted")}>
              {top && <Icon name="trophy" size={14} />}
              <b>{e.rank}</b>
            </span>
            <span className="flex min-w-0 items-center gap-2.5">
              <TnAvatar c={e.author} size={30} />
              <span
                role={onOpen ? "button" : undefined}
                tabIndex={onOpen ? 0 : undefined}
                className={cn("group grid min-w-0 gap-0.5 text-left", onOpen && "cursor-pointer focus-ring")}
                onClick={onOpen ? () => onOpen(e.author.id) : undefined}
                onKeyDown={onOpen ? (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onOpen(e.author.id) } } : undefined}
              >
                {onOpen ? (
                  <b className="truncate font-body text-14/[1.15] font-semibold transition-colors group-hover:text-accent-bright">{e.author.name}</b>
                ) : (
                  <TnName c={e.author} className="truncate font-body text-14/[1.15] font-semibold" />
                )}
                <i className="inline-flex items-center gap-1 truncate font-mono text-10/[1.2] not-italic text-txt-dim">
                  {e.tag ? e.tag + " · " : ""}
                  <DkFlag flag={e.author.flag} code={e.author.country} name={e.author.countryName} size={11} /> {e.author.countryName}
                </i>
              </span>
            </span>
            <span className="h-2 overflow-hidden border border-solid border-line-2 bg-base max-[720px]:hidden" aria-hidden="true">
              <i className="block h-full bg-[linear-gradient(90deg,var(--accent),var(--accent-bright))]" style={{ width: Math.max(6, frac * 100) + "%" }} />
            </span>
            <span className="inline-flex items-baseline gap-[0.3125rem] justify-self-end">
              <b className="font-mono text-15/none font-extrabold text-txt">{e.meta}</b>
              <span className="font-mono text-10/none text-txt-dim">{e.unit}</span>
              {e.verified ? (
                <span className="inline-grid place-items-center text-ok" title={t("verified")}><Icon name="check" size={11} /></span>
              ) : (
                <span className="inline-grid place-items-center text-txt-dim" title={t("unverified")}><Icon name="clock" size={11} /></span>
              )}
            </span>
            {onPin && <DkPin on={pinned === e.author.id} onClick={() => onPin(e.author.id)} size={13} />}
          </div>
        )
      })}
      {rows.length === 0 && <p className="font-mono text-12/[1.5] text-txt-dim">{t("noEntriesFor", { query: query || "" })}</p>}
    </div>
  )
}
