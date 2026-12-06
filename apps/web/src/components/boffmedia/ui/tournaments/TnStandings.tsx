"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { DkFlag, DkPin, DkTable } from "@/components/boffmedia/ui/tools/datakit"
import { TnAvatar, TnName } from "./TnEntrant"
import type { TnCompetitor } from "./tournaments-util"
import type { TnCrosstableData } from "./TnCrosstable"

// The crosstable moved to its own file (raw matrix markup, allow-listed); re-exported so imports keep working.
export { TnCrosstable } from "./TnCrosstable"
export type { TnCrosstableData } from "./TnCrosstable"

export interface TnStanding {
  rank: number
  c: TnCompetitor
  played: number
  w: number
  d: number
  l: number
  gf: number
  ga: number
  pts: number
}
export interface TnGroup {
  name: React.ReactNode
  label?: string
  done: number
  total: number
  standings: TnStanding[]
}
export interface TnLeague {
  table: TnStanding[]
  crosstable: TnCrosstableData
  done?: number
  total?: number
}

const diff = (s: TnStanding) => (s.gf - s.ga > 0 ? "+" : "") + (s.gf - s.ga)

// Round-robin mini group card. `.tn-group`
export function TnGroupCard({ group, advance = 2, onOpen, pinned, onPin }: { group: TnGroup; advance?: number; onOpen?: (id: string) => void; pinned?: string | null; onPin?: (id: string) => void }) {
  const t = useTranslations("torneos.standings")
  return (
    <div className="border border-solid border-line bg-panel">
      <div className="flex items-center justify-between border-b border-solid border-line bg-base-2 px-[0.8125rem] py-[0.5625rem]">
        <b className="font-display text-14/none font-bold uppercase tracking-text">{group.name}</b>
        <span className="font-mono text-10/none font-medium text-txt-dim">{t("playedOf", { done: group.done, total: group.total })}</span>
      </div>
      <DkTable
        className="border-0"
        columns={[
          { key: "rank", label: "#", w: 30 },
          { key: "c", label: t("colCompetitor") },
          { key: "played", label: t("colPlayed"), w: 34, align: "center" },
          { key: "rec", label: t("colRecord"), w: 66, align: "center" },
          { key: "diff", label: t("colDiff"), w: 42, align: "right" },
          { key: "pts", label: t("colPoints"), w: 40, align: "right" },
        ]}
      >
        <tbody>
          {group.standings.map((s) => {
            const adv = s.rank <= advance
            return (
              <tr
                key={s.c.id}
                onClick={() => onOpen?.(s.c.id)}
                className={cn(
                  onOpen && "is-click",
                  adv && "bg-[color-mix(in_srgb,var(--ok)_5%,transparent)]",
                  pinned === s.c.id && "!bg-[color-mix(in_srgb,var(--warn)_7%,transparent)]",
                )}
              >
                <td><span className={cn("font-mono text-12/none font-bold", adv ? "text-ok" : "text-txt-muted")}>{s.rank}</span></td>
                <td>
                  <span className="flex min-w-0 items-center gap-[0.5625rem]">
                    {s.c.kind === "team" ? <TnAvatar c={s.c} size={24} /> : <DkFlag flag={s.c.flag} code={s.c.country} name={s.c.countryName} size={14} />}
                    <TnName c={s.c} className="truncate font-body text-13/[1.2] font-semibold" />
                    {onPin && <DkPin checked={pinned === s.c.id} onClick={() => onPin(s.c.id)} size={12} />}
                  </span>
                </td>
                <td className="mono text-center text-txt-dim">{s.played}</td>
                <td className="text-center"><WdlCell s={s} /></td>
                <td className="mono text-right text-txt-muted">{diff(s)}</td>
                <td className="text-right"><span className="font-mono text-12/none font-bold">{s.pts}</span></td>
              </tr>
            )
          })}
        </tbody>
      </DkTable>
    </div>
  )
}

function WdlCell({ s }: { s: TnStanding }) {
  return (
    <span className="font-mono text-12">
      <b className="text-ok">{s.w}</b>-<i className="not-italic text-txt-muted">{s.d}</i>-<u className="no-underline text-bad">{s.l}</u>
    </span>
  )
}

// Recent form pips from the crosstable. `.tn-form`
export function TnForm({ c, league }: { c: TnCompetitor; league: TnLeague }) {
  const t = useTranslations("torneos.standings")
  const { entrants, grid } = league.crosstable
  const i = entrants.findIndex((e) => e.id === c.id)
  const res: string[] = []
  if (i >= 0) for (let j = 0; j < entrants.length; j++) { const g = grid[i][j]; if (g) res.push(g.r) }
  const last = res.slice(-5)
  return (
    <span className="inline-flex gap-[3px]">
      {last.length === 0 ? (
        <i className="not-italic text-txt-dim">—</i>
      ) : (
        last.map((r, k) => (
          <span
            key={k}
            title={r === "w" ? t("resultWin") : r === "l" ? t("resultLoss") : t("resultDraw")}
            className={cn("inline-grid h-[1.125rem] w-[1.125rem] place-items-center font-mono text-10/none font-extrabold text-white", r === "w" ? "bg-ok" : r === "l" ? "bg-bad" : "bg-line-dim")}
          >
            {r === "w" ? "V" : r === "l" ? "D" : "E"}
          </span>
        ))
      )}
    </span>
  )
}

// League (round robin) table. `.tn-ltable` on `.dk-table`
export function TnLeagueTable({ league, onOpen, pinned, onPin, promo = 4 }: { league: TnLeague; onOpen?: (id: string) => void; pinned?: string | null; onPin?: (id: string) => void; promo?: number }) {
  const t = useTranslations("torneos.standings")
  return (
    <DkTable
      minWidth="40rem"
      columns={[
        { key: "rank", label: "#", w: 44 },
        { key: "c", label: t("colCompetitor") },
        { key: "played", label: t("colPlayed"), w: 40, align: "center" },
        { key: "w", label: t("colW"), w: 40, align: "center" },
        { key: "d", label: t("colD"), w: 40, align: "center" },
        { key: "l", label: t("colL"), w: 40, align: "center" },
        { key: "diff", label: t("colDiff"), w: 64, align: "right" },
        { key: "form", label: t("colForm"), w: 130 },
        { key: "pts", label: t("colPoints"), w: 48, align: "right" },
      ]}
    >
      <tbody>
        {league.table.map((s) => (
          <tr
            key={s.c.id}
            onClick={() => onOpen?.(s.c.id)}
            className={cn(
              onOpen && "is-click",
              s.rank <= promo && "bg-[color-mix(in_srgb,var(--ok)_5%,transparent)]",
              pinned === s.c.id && "!bg-[color-mix(in_srgb,var(--warn)_7%,transparent)]",
            )}
          >
            <td><span className={cn("font-mono text-12/none font-bold", s.rank <= 3 ? "text-warn" : "text-txt-muted")}>{s.rank}</span></td>
            <td>
              <span className="flex min-w-0 items-center gap-[0.5625rem]">
                {s.c.kind === "team" ? <TnAvatar c={s.c} size={24} /> : <DkFlag flag={s.c.flag} code={s.c.country} name={s.c.countryName} size={15} />}
                <span className="grid min-w-0">
                  <TnName c={s.c} className="truncate font-body text-13/[1.2] font-semibold" />
                  {s.c.tag && <i className="truncate font-mono text-10/[1.2] not-italic text-txt-dim">{s.c.kind === "team" ? s.c.tag : "@" + s.c.tag}</i>}
                </span>
                {onPin && <DkPin checked={pinned === s.c.id} onClick={() => onPin(s.c.id)} size={13} />}
              </span>
            </td>
            <td className="mono text-center text-txt-dim">{s.played}</td>
            <td className="mono text-center text-ok">{s.w}</td>
            <td className="mono text-center text-txt-muted">{s.d}</td>
            <td className="mono text-center text-bad">{s.l}</td>
            <td className="mono text-right text-txt-muted">{diff(s)}</td>
            <td><TnForm c={s.c} league={league} /></td>
            <td className="text-right"><span className="font-mono text-14 font-extrabold">{s.pts}</span></td>
          </tr>
        ))}
      </tbody>
    </DkTable>
  )
}
