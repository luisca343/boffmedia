"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { TournamentAddress } from "@/components/boffmedia/ui/tournaments/TnMatchLink"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { DkBracket } from "@/components/boffmedia/ui/tools/datakit"
import {
  TnBracketMatch,
  TnDoubleBracket,
  TnGroupCard,
  TnLeagueTable,
  TnCrosstable,
  TnLeaderboard,
  TnEntrant,
  TnName,
  TnPairings,
} from "@/components/boffmedia/ui/tournaments"
import type {
  TournamentDetailApi,
  TnPhaseApi,
  TnAdvanceRuleApi,
  TnViewApi,
  TnFormat,
  TnStandingApi,
} from "@/services/api/boffmedia/tournamentsService"
import * as A from "../_lib/adapt"
import { CAPTION, DkTable, SearchInput, Seg } from "@boffmedia/ui"

export function TorneoView({ detail }: { detail: TournamentDetailApi }) {
  const t = useTranslations("torneos")
  const phases = detail.phases ?? []
  const params = useSearchParams()
  const activeId = Number(params.get("phase")) || detail.activePhaseId
  const active =
    phases.find((p) => p.id === activeId) ??
    phases.find(p => p.id === detail.activePhaseId) ??
    phases.find((p) => p.status === "live") ??
    phases[phases.length - 1]

  return (
    <TournamentAddress.Provider value={{ slug: detail.slug, phase: active?.id }}>
      <div className="grid min-w-0 gap-4">
        {phases.length > 1 && (
          <Scroll>
            <Seg size="sm" value={String(active.id)}
              onChange={v => changeView({ phase: v, round: null, tab: null })}
              aria-label={t("view.phaseAriaLabel")}
              options={phases.map(p => ({ value: String(p.id), label: p.name }))}
            />
          </Scroll>
        )}
        <PhaseBody key={active?.id} format={active?.format ?? detail.format}
          view={active?.view ?? detail.view} champion={A.comp(detail.champion)} phase={active ?? null} t={t} />
      </div>
    </TournamentAddress.Provider>
  )
}

function changeView(values: Record<string, string | null>) {
  const url = new URL(window.location.href)
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  window.history.replaceState(null, "", url)
}

function PhaseBody({
  format,
  view,
  champion,
  phase,
  t,
}: {
  format: TnFormat
  view: TnViewApi
  champion: ReturnType<typeof A.comp>
  phase: TnPhaseApi | null
  t: ReturnType<typeof useTranslations>
}) {
  // `t` is scoped to `torneos`; round names live under `torneos.bracket`.
  const tb: A.BracketT = (k, v) => t(`bracket.${k}`, v)
  switch (format) {
    case "single":
      return (
        <div className="grid gap-4">
          <div className="min-w-0 max-sm:[&>div]:flex-col max-sm:[&>div>div]:w-full">
            <DkBracket
              rounds={A.bracketRounds(view.rounds, tb)}
              renderMatch={(m) => <TnBracketMatch m={m} champion={champion} />}
            />
          </div>
          {view.thirdPlace && (
            <div className="grid gap-1.5">
              <span className={cn(CAPTION, "text-txt-dim")}>
                {t("view.thirdPlace")}
              </span>
              <div className="max-w-[17.5rem]">
                <TnBracketMatch m={A.match(view.thirdPlace)} champion={null} />
              </div>
            </div>
          )}
        </div>
      )
    case "double":
      return (
        <TnDoubleBracket
          d={{
            winners: A.bracketRounds(view.winners, tb),
            losers: A.bracketRounds(view.losers, tb),
            grandFinal: view.grandFinal ? A.match(view.grandFinal) : null,
            champion,
          }}
        />
      )
    case "roundrobin":
      return <LeagueBlock view={view} t={t} />
    case "groups":
      return <GroupsBlock view={view} champion={champion} tb={tb} />
    case "swiss":
      return <SwissBlock view={view} phase={phase} t={t} />
    case "leaderboard":
      return <TnLeaderboard lb={A.leaderboard(view)} />
    default:
      return null
  }
}

function Scroll({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>
}

function LeagueBlock({ view, t }: { view: TnViewApi; t: ReturnType<typeof useTranslations> }) {
  const [seg, setSeg] = useState<"table" | "cross">("table")
  const league = A.league(view)
  return (
    <div className="grid gap-3">
      <Seg
        size="sm"
        value={seg}
        onChange={(v) => setSeg(v as "table" | "cross")}
        aria-label={t("league.ariaLabel")}
        options={[
          { value: "table", label: t("league.tableTab") },
          { value: "cross", label: t("league.crossTab") },
        ]}
      />
      {seg === "table" ? (
        <TnLeagueTable league={league} />
      ) : (
        <Scroll>
          <TnCrosstable crosstable={league.crosstable} />
        </Scroll>
      )}
    </div>
  )
}

function GroupsBlock({
  view,
  champion,
  tb,
}: {
  view: TnViewApi
  champion: ReturnType<typeof A.comp>
  tb: A.BracketT
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {(view.groups ?? []).map((g) => (
          <TnGroupCard key={g.id} group={A.group(g)} advance={g.advance} />
        ))}
      </div>
      {view.knockout && (
        <Scroll>
          <DkBracket
            rounds={A.bracketRounds(view.knockout.rounds, tb)}
            renderMatch={(m) => <TnBracketMatch m={m} champion={champion} />}
          />
        </Scroll>
      )}
    </div>
  )
}

function SwissBlock({
  view,
  phase,
  t,
}: {
  view: TnViewApi
  phase: TnPhaseApi | null
  t: ReturnType<typeof useTranslations>
}) {
  const rows = view.standings ?? []
  // Server-computed: the advancement rule lives in one place now. `advance` is
  // still read below, but only to LABEL the cut ("top 8", "X-2 or better") —
  // never to decide who is above it.
  const advance = phase?.advance ?? null
  const qualified = new Set(advance ? phase?.projectedQualifierIds ?? [] : [])
  const completed = phase?.status === "completed"
  // Index of the last qualifying row (in display order) → cut-line position.
  let lastCut = -1
  rows.forEach((s, i) => {
    if (qualified.has(s.c.id)) lastCut = i
  })

  const pairingRounds = (view.rounds ?? []).map((r) => ({
    round: r[0]?.roundNumber ?? 0,
    matches: r.map(A.match),
  }))
  const params = useSearchParams()
  const round = Number(params.get("round"))
  const seg = round || params.get("tab") === "pairings" ? "pairings" : "standings"

  const standings = (
    <SwissStandings
      rows={rows}
      qualified={qualified}
      lastCutIndex={advance ? lastCut : -1}
      dimEliminated={completed && !!advance}
      advance={advance}
      t={t}
    />
  )

  // No pairings yet → just the standings (no tabs to separate).
  if (pairingRounds.length === 0) return standings

  return (
    <div className="grid gap-3">
      <Seg
        size="sm"
        value={seg}
        onChange={v => changeView({ tab: v, round: null })}
        aria-label={t("swiss.ariaLabel")}
        options={[
          { value: "standings", label: t("swiss.standingsTab") },
          { value: "pairings", label: t("swiss.pairingsTab") },
        ]}
      />
      {seg === "standings" ? standings : <TnPairings rounds={pairingRounds} selected={round} onRound={n => changeView({ phase: phase ? String(phase.id) : null, round: String(n) })} />}
    </div>
  )
}

function SwissStandings({
  rows,
  qualified,
  lastCutIndex,
  dimEliminated,
  advance,
  t,
}: {
  rows: TnStandingApi[]
  qualified: Set<string>
  lastCutIndex: number
  dimEliminated: boolean
  advance: TnAdvanceRuleApi | null
  t: ReturnType<typeof useTranslations>
}) {
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()
  const visible = needle ? rows.filter(({ c }) =>
    [c.name, c.tag, c.handle].some(value => value?.toLowerCase().includes(needle)),
  ) : rows
  const hasDraws = rows.some(s => s.d > 0)
  const resistance = rows.some(s => s.omw != null)
  const cutLabel = advance?.type==="min_points"?t("swiss.cutPoints",{count:advance.count??0}):advance?.type==="asymmetric"?t("swiss.cutAsymmetric",{count:advance.count??0}):
    advance?.type === "record"
      ? t("swiss.cutRecord", { maxLosses: advance.maxLosses ?? 0 })
      : advance?.type === "top_n"
        ? t("swiss.cutTopN", { count: advance.count ?? "" })
        : advance?.type === "top_or_record"
          ? t("swiss.cutTopOrRecord", { count: advance.count ?? "", maxLosses: advance.maxLosses ?? 0 })
          : t("swiss.cut")

  return (
    <div className="grid min-w-0 gap-2">
      <SearchInput value={query} onChange={setQuery} placeholder={t("swiss.search")} aria-label={t("swiss.search")} />
      {visible.length === 0 && <p role="status">{t("swiss.noResults")}</p>}
      <DkTable
        className="min-w-0 max-sm:[&_table]:table-fixed max-sm:[&_td]:!px-1 max-sm:[&_th]:!px-1 max-sm:[&_th:nth-child(4)]:w-16 max-sm:[&_th:nth-child(6)]:w-10"
        columns={[
          { key: "rank", label: t("swiss.colRank"), w: 32, align: "center" },
          { key: "competitor", label: t("swiss.colCompetitor") },
          { key: "played", className: "max-sm:hidden", label: t("swiss.colPlayed"), align: "center" },
          { key: "record", label: <span className="text-accent-bright"><span className="sm:hidden">{t(hasDraws ? "swiss.colFullRecord" : "swiss.colRecord")}</span><span className="max-sm:hidden">{t("swiss.colRecord")}</span></span>, align: "center" },
          { key: "fullRecord", className: "max-sm:hidden", label: t("swiss.colFullRecord"), align: "center" },
          { key: "points", label: t("swiss.colPoints"), align: "right" },
          ...(resistance ? [{ key: "resistance", className: "max-sm:hidden", label: t("swiss.resistance"), align: "right" as const }] : []),
        ]}
      >
        <tbody>
          {visible.map((s, i) => {
            const competitor = A.standing(s).c
            const resistanceText = [s.omw, s.oomw].map(n => n == null ? "—" : (100 * n).toFixed(2) + "%").join(" / ")
            const isQ = qualified.has(s.c.id)
            const dim = dimEliminated && !isQ
            const row = (
              <tr key={s.c.id} className={cn("transition-opacity", dim && "opacity-40")}>
                <td className="mono text-center text-txt-muted">{s.rank}</td>
                <td>
                  <span className="max-sm:hidden"><TnEntrant c={competitor} /></span>
                  <span className="block whitespace-normal [overflow-wrap:anywhere] sm:hidden">
                    <TnName c={competitor} className="font-semibold" />
                    {resistance && <span className="block font-mono text-11 text-txt-muted">
                      <span className="sr-only">{t("swiss.resistance")} </span>
                      {resistanceText}
                    </span>}
                  </span>
                  {isQ && <span className="text-11 text-accent-bright">{t(dimEliminated ? "swiss.qualified" : "swiss.projected")}</span>}
                </td>
                <td className="mono text-center max-sm:hidden">{s.played}</td>
                <td className={cn("mono text-center", isQ ? "text-accent-bright" : "text-txt-muted")}>
                  {s.w}-{hasDraws && <span className="sm:hidden">{s.d}-</span>}{s.l}
                </td>
                <td className="mono text-center text-txt-dim max-sm:hidden">
                  {s.w}-{s.d}-{s.l}
                </td>
                <td className="mono text-right text-txt-muted">{s.pts}</td>
                {resistance && <td className="mono whitespace-nowrap text-right text-txt-muted max-sm:hidden">{resistanceText}</td>}
              </tr>
            )
            // Draw the cut line right after the last qualifying row.
            if (!needle && i === lastCutIndex && i < rows.length - 1) {
              return [
                row,
                <tr key={`cut-${s.c.id}`} aria-hidden>
                  <td colSpan={resistance ? 7 : 6} className="!p-0">
                    <div className="flex items-center gap-2 bg-accent-line/10 px-2 py-[3px]">
                      <span className="h-px flex-1 bg-accent-line" />
                      <span className={cn(CAPTION, "text-accent-bright")}>{cutLabel}</span>
                      <span className="h-px flex-1 bg-accent-line" />
                    </div>
                  </td>
                </tr>,
              ]
            }
            return row
          })}
        </tbody>
      </DkTable>
    </div>
  )
}
