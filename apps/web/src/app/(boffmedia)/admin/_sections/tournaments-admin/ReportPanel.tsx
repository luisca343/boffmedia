"use client"

import { useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Input, SearchInput, toast } from "@boffmedia/ui"
import { AvAction, AvAttention, AvMoreMenu } from "../../_components/ui/av-kit"
import { TournamentsService, type TnMatchApi } from "@/services/api/boffmedia/tournamentsService"
import { Group, useMatchAttention, useRoundLabel } from "./parts"
import { RoundScheduler } from "./PhasesEditor"

/** Rows a list opens with: a big Swiss round has hundreds, and the bracket sits below them. */
const FIRST_ROWS = 25
const MORE_ROWS = 50

export function ReportPanel({
  tid,
  slug,
  bestOf,
  matches,
  onReported,
}: {
  tid: number
  slug: string
  bestOf: number
  matches: TnMatchApi[]
  onReported: () => void
}) {
  const t = useTranslations("tournaments")
  const roundLabel = useRoundLabel(matches)
  const matchAttention = useMatchAttention(slug, matches)
  const [scores, setScores] = useState<Record<number, { a: string; b: string }>>({})
  const [amendId, setAmendId] = useState<number | null>(null)
  const [query, setQuery] = useState("")

  const send = async (
    m: TnMatchApi,
    body: {
      topScore: number
      botScore: number
      winnerParticipantId?: number
      amend?: boolean
      forfeit?: boolean
    },
  ) => {
    const r = await TournamentsService.report(tid, m.id, body)
    if (r.error) toast.error(r.error)
    else { setAmendId(null); onReported() }
  }

  const report = async (m: TnMatchApi, amend = false) => {
    const s = scores[m.id] ?? { a: "", b: "" }
    if (s.a === "" || s.b === "") return toast.error(t("resultRequired"))
    const a = +s.a
    const b = +s.b
    const winnerParticipantId = a === b ? undefined : a > b ? Number(m.top!.id) : Number(m.bot!.id)
    await send(m, { topScore: a, botScore: b, winnerParticipantId, amend })
  }

  const forfeit = async (m: TnMatchApi, winnerSide: "top" | "bot") => {
    const winnerParticipantId = Number((winnerSide === "top" ? m.top : m.bot)!.id)
    await send(m, { topScore: 0, botScore: 0, winnerParticipantId, forfeit: true })
  }

  const ELIM = ["winners", "losers", "grand"]
  const currentRound: Record<string, number> = {}
  for (const b of ELIM) {
    const inB = matches.filter((m) => m.bracket === b)
    if (!inB.length) continue
    const open = inB.filter((m) => m.status !== "completed" && m.status !== "bye")
    currentRound[b] = open.length ? Math.min(...open.map((m) => m.roundNumber)) : Infinity
  }
  const isLocked = (m: TnMatchApi) =>
    ELIM.includes(m.bracket) && m.roundNumber > (currentRound[m.bracket] ?? Infinity)

  const ready = matches.filter((m) => m.status === "ready" && m.top && m.bot)
  const reportable = ready.filter((m) => !isLocked(m))
  const waiting = ready.filter((m) => isLocked(m))
  // The latest round first: it is the one a correction is about.
  const resolved = matches
    .filter((m) => m.status === "completed" && m.top && m.bot)
    .sort((a, b) => b.roundNumber - a.roundNumber)

  const needle = query.trim().toLowerCase()
  const found = (m: TnMatchApi) =>
    !needle || [m.top, m.bot].some((c) => c?.name.toLowerCase().includes(needle))
  const searchable = reportable.length + resolved.length > FIRST_ROWS
  const noneFound = needle !== "" && !reportable.some(found) && !resolved.some(found)

  const groups = new Map<string, { label: string; items: TnMatchApi[] }>()
  for (const m of reportable) {
    const key = `${m.bracket}#${m.roundNumber}`
    if (!groups.has(key)) groups.set(key, { label: roundLabel(m), items: [] })
    groups.get(key)!.items.push(m)
  }
  const bracketRank = (b: string) =>
    ["winners", "group", "league", "swiss", "losers", "grand"].indexOf(b)
  const orderedGroups = [...groups.entries()].sort(([ka], [kb]) => {
    const [ba, ra] = ka.split("#")
    const [bb, rb] = kb.split("#")
    return bracketRank(ba) - bracketRank(bb) || Number(ra) - Number(rb)
  })

  const setScore = (id: number, patch: Partial<{ a: string; b: string }>) =>
    setScores((cur) => {
      const base = cur[id] ?? { a: "", b: "" }
      return { ...cur, [id]: { ...base, ...patch } }
    })

  if (matches.length === 0) return null
  const disputed = matches.filter((m) => m.proposalState === "disputed")
  const judge = matches.filter((m) => m.judgeRequestedAt && m.proposalState !== "disputed")

  const waitingOnStaff = [...disputed, ...judge]

  return (
    <>
      {/* A disputed result or a judge request is someone waiting on staff, so
          it comes first and links straight through to the table. */}
      {waitingOnStaff.length > 0 && (
        <Group title={t("attention.title")} hint={t("attentionHint")}>
          <AvAttention items={waitingOnStaff.map(matchAttention)} empty={null} className="[&>li]:border-solid" />
        </Group>
      )}

      {searchable && (
        <div className="grid gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder={t("matchSearch")}
            aria-label={t("matchSearch")}
            className="max-w-[23.75rem]"
          />
          {noneFound && <p role="status" className="font-body text-14 text-txt-muted">{t("matchSearchNone")}</p>}
        </div>
      )}

      {reportable.length === 0 && (
        <Group title={t("pendingTitle")}>
          <p className="pt-3.5 font-body text-14 text-txt-muted">{waiting.length > 0 ? t("reportWaiting") : t("reportNone")}</p>
        </Group>
      )}
      {orderedGroups.map(([key, g], i) => g.items.some(found) && (
        <Group
          key={key}
          title={g.label}
          hint={[
            t("pendingN", { count: g.items.length }),
            t("bestOfN", { n: bestOf }),
            i === 0 && waiting.length > 0 ? t("reportLocked", { count: waiting.length }) : null,
          ].filter(Boolean).join(" · ")}
          aside={<RoundScheduler tid={tid} items={g.items} onScheduled={onReported} />}
        >
          <Rows key={needle} items={g.items.filter(found)} render={(m) => {
            const s = scores[m.id] ?? { a: "", b: "" }
            const filled = s.a !== "" && s.b !== ""
            return (
              <MatchRow
                key={m.id}
                match={m}
                score={s}
                onScore={(patch) => setScore(m.id, patch)}
                actions={
                  <>
                    <Button size="sm" disabled={!filled} onClick={() => report(m)}>{t("save")}</Button>
                    <AvMoreMenu
                      items={(["top", "bot"] as const).map((side) => ({
                        label: t("forfeitWin", { name: m[side]?.name ?? "—" }),
                        icon: "flag" as const,
                        onSelect: () => void forfeit(m, side),
                      }))}
                    />
                  </>
                }
              />
            )
          }} />
        </Group>
      ))}

      {resolved.some(found) && (
        <Group title={t("resultsTitle")} hint={t("playedN", { count: resolved.length })}>
          <Rows key={needle} items={resolved.filter(found)} render={(m) => {
            const editing = amendId === m.id
            const s = scores[m.id] ?? { a: "", b: "" }
            const filled = s.a !== "" && s.b !== ""
            return (
              <MatchRow
                key={m.id}
                match={m}
                score={editing ? s : undefined}
                onScore={(patch) => setScore(m.id, patch)}
                actions={
                  editing ? (
                    <>
                      <Button size="sm" disabled={!filled} onClick={() => report(m, true)}>{t("save")}</Button>
                      <AvAction name="x" aria-label={t("cancel")} onClick={() => setAmendId(null)} />
                    </>
                  ) : (
                    <AvAction
                      name="edit"
                      aria-label={t("correctResult", { a: m.top?.name ?? "—", b: m.bot?.name ?? "—" })}
                      onClick={() => { setAmendId(m.id); setScore(m.id, { a: String(m.g1 ?? 0), b: String(m.g2 ?? 0) }) }}
                    />
                  )
                }
              />
            )
          }} />
        </Group>
      )}
    </>
  )
}

/** The first rows of a long list, and a button for the next ones. */
function Rows({ items, render }: { items: TnMatchApi[]; render: (m: TnMatchApi) => ReactNode }) {
  const t = useTranslations("tournaments")
  const [limit, setLimit] = useState(FIRST_ROWS)
  const rest = items.length - limit
  return (
    <>
      {items.slice(0, limit).map(render)}
      {rest > 0 && (
        <div className="flex flex-wrap items-center gap-3 pt-3">
          <Button size="sm" icon="chevronDown" onClick={() => setLimit(limit + MORE_ROWS)}>
            {t("showMoreN", { count: Math.min(rest, MORE_ROWS) })}
          </Button>
          <span className="font-body text-13 text-txt-muted">{t("shownOf", { shown: limit, total: items.length })}</span>
        </div>
      )}
    </>
  )
}

/**
 * Two players and their score, typed in or printed. One line on a desk; on a
 * phone each player gets a line with their own figure beside the name.
 */
function MatchRow({
  match,
  score,
  onScore,
  actions,
}: {
  match: TnMatchApi
  /** What is being typed. Without it the row prints the saved result. */
  score?: { a: string; b: string }
  onScore: (patch: Partial<{ a: string; b: string }>) => void
  actions: ReactNode
}) {
  const side = (which: "a" | "b") => {
    const player = which === "a" ? match.top : match.bot
    const saved = (which === "a" ? match.g1 : match.g2) ?? 0
    const won = !score && match.winner != null && match.winner.id === player?.id
    return (
      <div className={cn("flex min-w-0 flex-1 items-center gap-3 md:justify-end", which === "b" && "md:flex-row-reverse")}>
        <span className={cn("min-w-0 truncate font-body text-14 max-md:flex-1", won ? "font-semibold text-txt" : score ? "text-txt" : "text-txt-muted")}>
          {player?.name}
        </span>
        {score ? (
          <Input
            size="sm"
            type="number"
            min={0}
            value={score[which]}
            onChange={(e) => onScore({ [which]: e.target.value })}
            className="w-14 shrink-0 text-center tabular-nums"
            aria-label={player?.name}
            placeholder="–"
          />
        ) : (
          <span className={cn("w-8 shrink-0 text-center font-body text-15 tabular-nums", won ? "font-semibold text-txt" : "text-txt-muted")}>{saved}</span>
        )}
      </div>
    )
  }
  return (
    <div className="flex items-center gap-4 border-b border-solid border-line py-2 last:border-b-0">
      <div className="flex min-w-0 flex-1 items-center gap-3 max-md:flex-col max-md:items-stretch max-md:gap-1.5">
        {side("a")}
        <span aria-hidden className="text-txt-dim max-md:hidden">–</span>
        {side("b")}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-0.5 md:min-w-28">{actions}</div>
    </div>
  )
}
