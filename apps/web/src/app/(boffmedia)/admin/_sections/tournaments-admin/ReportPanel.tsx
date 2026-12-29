"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Input, Icon, Modal, SearchInput, toast } from "@boffmedia/ui"
import { AvAction, AvMoreMenu } from "../../_components/ui/av-kit"
import {
  TournamentsService,
  type TnMatchApi,
  type TnMatchDetailApi,
} from "@/services/api/boffmedia/tournamentsService"
import { Group, useRoundLabel } from "./parts"
import { openIncidents } from "./lifecycle"
import { LiveMatchChat } from "@/app/(boffmedia)/torneos/[slug]/partida/[mid]/_components/LiveMatchChat"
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
  const [scores, setScores] = useState<Record<number, { a: string; b: string }>>({})
  const [editingMatch, setEditingMatch] = useState<TnMatchApi | null>(null)
  type Decision = { match: TnMatchApi; body: Parameters<typeof TournamentsService.report>[2] }
  const [review, setReview] = useState<Decision | null>(null)
  const [saving, setSaving] = useState(false)
  const pending = useRef(false)
  const [active, setActive] = useState<number | null>(null)
  const [filter, setFilter] = useState<"all" | "judge" | "disputed">("all")
  const [limit, setLimit] = useState(FIRST_ROWS)
  const [query, setQuery] = useState("")

  const publish = async () => {
    if (!review || pending.current) return
    const { match, body } = review
    const latest = matches.find((m) => m.id === match.id)
    if (!latest || latest.version !== match.version || latest.status !== match.status) {
      toast.error(t("tableChanged"))
      setReview(null)
      setEditingMatch(null)
      onReported()
      return
    }
    pending.current = true
    setSaving(true)
    try {
      const result = await TournamentsService.report(tid, match.id, body)
      if (!result.success)
        toast.error(
          result.statusCode && result.statusCode < 500
            ? result.error || t("tableChanged")
            : t("checkPublication"),
        )
      else
        setScores((old) => {
          const next = { ...old }
          delete next[match.id]
          return next
        })
    } catch {
      toast.error(t("checkPublication"))
    } finally {
      setEditingMatch(null)
      setReview(null)
      setActive(null)
      pending.current = false
      setSaving(false)
      onReported()
    }
  }

  const report = (m: TnMatchApi, amend = false) => {
    const s = scores[m.id] ?? { a: "", b: "" }
    if (s.a === "" || s.b === "") return toast.error(t("resultRequired"))
    const a = +s.a
    const b = +s.b
    const winnerParticipantId = a === b ? undefined : a > b ? Number(m.top!.id) : Number(m.bot!.id)
    const n = m.bestOf || bestOf
    if (
      ![a, b].every((v) => Number.isInteger(v) && v >= 0) ||
      a + b > n ||
      Math.max(a, b) > Math.ceil(n / 2) ||
      (a === b && ELIM.includes(m.bracket))
    )
      return toast.error(t("invalidScore", { n }))
    setReview({
      match: m,
      body: {
        topScore: a,
        botScore: b,
        winnerParticipantId,
        amend,
        amendVersion: amend ? m.version : undefined,
      },
    })
  }

  const forfeit = (m: TnMatchApi, winnerSide: "top" | "bot") => {
    const winnerParticipantId = Number((winnerSide === "top" ? m.top : m.bot)!.id)
    setReview({ match: m, body: { topScore: 0, botScore: 0, winnerParticipantId, forfeit: true } })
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

  const ready = matches.filter((m) => (m.status === "ready" || m.status === "live") && m.top && m.bot)
  const reportable = ready.filter((m) => !isLocked(m))
  const waiting = ready.filter((m) => isLocked(m))
  // The latest round first: it is the one a correction is about.
  const resolved = matches
    .filter((m) => m.status === "completed" && m.top && m.bot)
    .sort((a, b) => b.roundNumber - a.roundNumber)

  const needle = query.trim().toLowerCase()
  const found = (m: TnMatchApi) =>
    !needle ||
    String(m.position + 1) === needle.replace(/^#/, "") ||
    [m.top, m.bot].some((c) => c?.name.toLowerCase().includes(needle))
  const searchable = reportable.length + resolved.length > FIRST_ROWS
  const noneFound = needle !== "" && !reportable.some(found) && !resolved.some(found)

  const groups = new Map<string, { label: string; items: TnMatchApi[] }>()
  for (const m of reportable) {
    const key = `${m.bracket}#${m.roundNumber}`
    if (!groups.has(key)) groups.set(key, { label: roundLabel(m), items: [] })
    groups.get(key)!.items.push(m)
  }
  const bracketRank = (b: string) => ["winners", "group", "league", "swiss", "losers", "grand"].indexOf(b)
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
  const waitingOnStaff = openIncidents(matches)
  const queue = waitingOnStaff.filter(
    (m) => found(m) && (filter === "all" || (filter === "disputed") === (m.proposalState === "disputed")),
  )
  const selected = reportable.find((m) => m.id === active)
  const winner =
    review &&
    [review.match.top, review.match.bot].find((p) => p && Number(p.id) === review.body.winnerParticipantId)
  const table = (m: TnMatchApi) => t("roundTable", { round: roundLabel(m), table: m.position + 1 })

  return (
    <>
      {selected && !review && (
        <Modal open onClose={() => setActive(null)} title={table(selected)}>
          <MatchRow
            match={selected}
            score={scores[selected.id] ?? { a: "", b: "" }}
            onScore={(patch) => setScore(selected.id, patch)}
            actions={null}
          />
          <div className="flex flex-wrap gap-3 py-4">
            <Button variant="pri" onClick={() => report(selected)}>
              {t("reviewResult")}
            </Button>
            <AvMoreMenu
              items={(["top", "bot"] as const).map((side) => ({
                label: t("forfeitWin", { name: selected[side]?.name ?? "—" }),
                icon: "flag" as const,
                onSelect: () => forfeit(selected, side),
              }))}
            />
          </div>
          <JudgeChat key={selected.id} slug={slug} id={selected.id} />
        </Modal>
      )}
      {review && (
        <Modal
          open
          onClose={() => !saving && setReview(null)}
          title={t("reviewResult")}
          footer={
            <div className="flex flex-wrap justify-end gap-3">
              <Button disabled={saving} onClick={() => setReview(null)}>
                {t("cancel")}
              </Button>
              <Button variant="pri" disabled={saving} onClick={publish}>
                {t("publishResult")}
              </Button>
            </div>
          }
        >
          <div className="grid gap-4 break-words">
            <strong>{table(review.match)}</strong>
            {review.body.amend && (
              <span>{t("beforeScore", { a: review.match.g1 ?? 0, b: review.match.g2 ?? 0 })}</span>
            )}
            <div className="grid grid-cols-[1fr_auto] gap-3 border-y border-line py-3">
              <span>{review.match.top?.name}</span>
              <b>{review.body.forfeit ? "—" : review.body.topScore}</b>
              <span>{review.match.bot?.name}</span>
              <b>{review.body.forfeit ? "—" : review.body.botScore}</b>
            </div>
            <strong>
              {winner
                ? t(review.body.forfeit ? "forfeitWin" : "reviewWinner", { name: winner.name })
                : t("reviewDraw")}
            </strong>
            <p>{t("reviewImpact")}</p>
          </div>
        </Modal>
      )}
      {(searchable || waitingOnStaff.length > 0 || query) && (
        <div className="grid gap-3">
          <SearchInput
            value={query}
            onChange={(v) => {
              setQuery(v)
              setLimit(FIRST_ROWS)
            }}
            placeholder={t("matchSearch")}
            aria-label={t("matchSearch")}
            className="max-w-[23.75rem]"
          />
          {noneFound && (
            <p role="status" className="font-body text-14 text-txt-muted">
              {t("matchSearchNone")}
            </p>
          )}
        </div>
      )}

      {waitingOnStaff.length > 0 && (
        <Group title={t("attention.title")} hint={t("attentionHint")}>
          <div className="flex flex-wrap gap-4 border-b border-line">
            {(["all", "disputed", "judge"] as const).map((key) => (
              <button
                type="button"
                className={cn("min-h-11 text-14", filter === key && "border-b-2 font-bold")}
                key={key}
                aria-pressed={filter === key}
                onClick={() => {
                  setFilter(key)
                  setLimit(FIRST_ROWS)
                }}
              >
                {t(key === "all" ? "allTables" : key === "judge" ? "judgeTables" : "disputedTables")}
              </button>
            ))}
          </div>
          {queue.length === 0 && <p role="status">{t("matchSearchNone")}</p>}
          {queue.slice(0, limit).map((m) => {
            const disputed = m.proposalState === "disputed"
            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-3 text-14"
              >
                <div className="min-w-0 max-md:w-full">
                  <b>{table(m)}</b>
                  <p className="truncate">
                    {m.top?.name} · {m.bot?.name}
                  </p>
                </div>
                <span className="inline-flex items-center gap-2">
                  <Icon
                    name={disputed ? "alert" : "bell"}
                    size={16}
                    aria-hidden
                    className={disputed ? "text-bad" : "text-warn"}
                  />
                  {t(disputed ? "disputedTables" : "judgeTables")}
                  {m.judgeRequestedAt && (
                    <time dateTime={m.judgeRequestedAt}>
                      {Math.max(0, Math.floor((Date.now() - Date.parse(m.judgeRequestedAt)) / 60000))} min
                    </time>
                  )}
                </span>
                <Button
                  size="sm"
                  onClick={() => {
                    setActive(m.id)
                  }}
                >
                  {t("attend")}
                </Button>
                <Button size="sm" href={`/torneos/${slug}/partida/${m.id}`} target="_blank" rel="noreferrer">
                  {t("attention.go.openMatch")}
                </Button>
              </div>
            )
          })}
          {queue.length > limit && (
            <Button onClick={() => setLimit(limit + MORE_ROWS)}>
              {t("showMoreN", { count: Math.min(MORE_ROWS, queue.length - limit) })}
            </Button>
          )}
        </Group>
      )}
      {reportable.length === 0 && (
        <Group title={t("pendingTitle")}>
          <p className="pt-3.5 font-body text-14 text-txt-muted">
            {waiting.length > 0 ? t("reportWaiting") : t("reportNone")}
          </p>
        </Group>
      )}
      {orderedGroups.map(
        ([key, g], i) =>
          g.items.some(found) && (
            <Group
              key={key}
              title={g.label}
              hint={[
                t("pendingN", { count: g.items.length }),
                t("bestOfN", { n: bestOf }),
                i === 0 && waiting.length > 0 ? t("reportLocked", { count: waiting.length }) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              aside={<RoundScheduler tid={tid} items={g.items} onScheduled={onReported} />}
            >
              <Rows
                key={needle}
                items={g.items.filter(found)}
                render={(m) => {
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
                          <Button size="sm" disabled={!filled} onClick={() => report(m)}>
                            {t("save")}
                          </Button>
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
                }}
              />
            </Group>
          ),
      )}

      {resolved.some(found) && (
        <Group title={t("resultsTitle")} hint={t("playedN", { count: resolved.length })}>
          <Rows
            key={needle}
            items={resolved.filter(found)}
            render={(m) => {
              const editing = editingMatch?.id === m.id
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
                        <Button size="sm" disabled={!filled} onClick={() => report(editingMatch!, true)}>
                          {t("save")}
                        </Button>
                        <AvAction name="x" aria-label={t("cancel")} onClick={() => setEditingMatch(null)} />
                      </>
                    ) : (
                      <AvAction
                        name="edit"
                        aria-label={t("correctResult", { a: m.top?.name ?? "—", b: m.bot?.name ?? "—" })}
                        onClick={() => {
                          setEditingMatch(m)
                          setScore(m.id, { a: String(m.g1 ?? 0), b: String(m.g2 ?? 0) })
                        }}
                      />
                    )
                  }
                />
              )
            }}
          />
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
          <span className="font-body text-13 text-txt-muted">
            {t("shownOf", { shown: limit, total: items.length })}
          </span>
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
      <div
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3 md:justify-end",
          which === "b" && "md:flex-row-reverse",
        )}
      >
        <span
          className={cn(
            "min-w-0 truncate font-body text-14 max-md:flex-1",
            won ? "font-semibold text-txt" : score ? "text-txt" : "text-txt-muted",
          )}
        >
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
          <span
            className={cn(
              "w-8 shrink-0 text-center font-body text-15 tabular-nums",
              won ? "font-semibold text-txt" : "text-txt-muted",
            )}
          >
            {saved}
          </span>
        )}
      </div>
    )
  }
  return (
    <div className="flex items-center gap-4 border-b border-solid border-line py-2 last:border-b-0">
      <span className="text-13 text-txt-muted">#{match.position + 1}</span>
      <div className="flex min-w-0 flex-1 items-center gap-3 max-md:flex-col max-md:items-stretch max-md:gap-1.5">
        {side("a")}
        <span aria-hidden className="text-txt-dim max-md:hidden">
          –
        </span>
        {side("b")}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-0.5 md:min-w-28">{actions}</div>
    </div>
  )
}

function JudgeChat({ slug, id }: { slug: string; id: number }) {
  const t = useTranslations("tournaments")
  const [detail, setDetail] = useState<TnMatchDetailApi | null>()
  useEffect(() => {
    let current = true
    TournamentsService.getMatchDetail(slug, id)
      .then((r) => {
        if (current) setDetail(r.data ?? null)
      })
      .catch(() => {
        if (current) setDetail(null)
      })
    return () => {
      current = false
    }
  }, [slug, id])
  if (detail === undefined) return <div aria-busy />
  if (!detail || detail.viewerRole !== "admin") return <p>{t("chatUnavailable")}</p>
  return (
    <>
      {detail.proposal && (
        <p className="border border-dashed border-line p-3">
          {t("draftScore", { a: detail.proposal.topScore, b: detail.proposal.botScore })}
        </p>
      )}
      <LiveMatchChat detail={detail} onChanged={() => {}} />
    </>
  )
}
