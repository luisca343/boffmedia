"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Banner, Button, CAPTION, Icon, toast } from "@boffmedia/ui"
import { TM_CARD, TM_CARD_HEAD, TM_CARD_H3 } from "@/components/boffmedia/ui/tournaments"
import { reportPickClasses } from "@/components/boffmedia/ui/tournaments/TmReport"
import { TournamentsService, type TnMatchDetailApi } from "@/services/api/boffmedia/tournamentsService"

type PanelPhase = "edit" | "awaiting" | "incoming" | "verified" | "dispute"

const PHASE_LABEL = {
  verified: "phaseVerified",
  awaiting: "phaseAwaiting",
  dispute: "phaseDispute",
  incoming: "phaseIncoming",
} as const

export function LiveReportPanel({
  detail,
  meName,
  oppName,
  onChanged,
}: {
  detail: TnMatchDetailApi
  meName: string
  oppName: string
  onChanged: () => void
}) {
  const t = useTranslations("torneos.report")
  const bestOf = Math.max(1, detail.bestOf)
  const majority = Math.ceil(bestOf / 2)
  const [games, setGames] = React.useState<(string | null)[]>(() => Array(bestOf).fill(null))
  const [busy, setBusy] = React.useState(false)
  // Closes the double-click window that `busy` alone leaves open.
  const inFlight = React.useRef(false)
  React.useEffect(() => {
    setGames((g) => (g.length === bestOf ? g : Array(bestOf).fill(null)))
  }, [bestOf])

  const resolved = detail.status === "completed" || detail.status === "bye"
  const proposal = detail.proposal
  const phase: PanelPhase = resolved
    ? "verified"
    : proposal?.state === "disputed"
      ? "dispute"
      : proposal
        ? proposal.mine
          ? "awaiting"
          : "incoming"
        : "edit"

  // My score line from the viewer's perspective.
  const myFinal = detail.viewerRole === "top" ? (detail.g1 ?? 0) : (detail.g2 ?? 0)
  const oppFinal = detail.viewerRole === "top" ? (detail.g2 ?? 0) : (detail.g1 ?? 0)
  const iWon = detail.winner
    ? detail.winner.id === (detail.viewerRole === "top" ? detail.top : detail.bot)?.id
    : myFinal > oppFinal

  const wins = games.filter((g) => g === "W").length
  const losses = games.filter((g) => g === "L").length
  const vgc = detail.vgcBo3 && bestOf === 3
  const swiss = detail.bracket === "swiss"
  const nGames = games.filter(Boolean).length
  const decisive =
    wins >= majority ||
    losses >= majority ||
    (vgc && nGames >= 3 && (wins !== losses || (swiss && nGames === 4)))
  const sudden = vgc && nGames >= 3 && !decisive
  const resultText =
    wins > losses
      ? t("resultWin", { w: wins, l: losses })
      : losses > wins
        ? t("resultLoss", { l: losses, w: wins })
        : t("resultNone")

  const shown = proposal
    ? [...proposal.games]
    : sudden && nGames < 16
      ? [...games.slice(0, nGames), null]
      : games
  const [offline, setOffline] = React.useState(false)
  const [uncertain, setUncertain] = React.useState(false)
  const [draftChanged, setDraftChanged] = React.useState(false)
  React.useEffect(() => {
    const lost = () => setOffline(true)
    const back = () => {
      setOffline(false)
      setUncertain(true)
      onChanged()
    }
    setOffline(!navigator.onLine)
    window.addEventListener("offline", lost)
    window.addEventListener("online", back)
    return () => {
      window.removeEventListener("offline", lost)
      window.removeEventListener("online", back)
    }
  }, [onChanged])
  React.useEffect(() => {
    setUncertain(false)
  }, [detail])
  React.useEffect(() => {
    if (phase === "incoming" && games.some(Boolean)) setDraftChanged(true)
  }, [phase, games])
  const blocked = offline || busy || uncertain
  const locked = phase !== "edit" || busy
  const setGame = (i: number, val: string) => {
    if (locked) return
    setGames((old) =>
      Array.from({ length: Math.max(bestOf, i + 1) }, (_, j) =>
        j < i ? old[j] : j === i && old[j] !== val ? val : null,
      ),
    )
  }
  const write = async (accept?: boolean) => {
    if (blocked || inFlight.current || (accept === undefined && !decisive)) return
    inFlight.current = true
    setBusy(true)
    try {
      const r =
        accept === undefined
          ? await TournamentsService.propose(detail.tournamentId, detail.id, games.join(""))
          : await TournamentsService.confirm(detail.tournamentId, detail.id, accept)
      if (r.error && r.statusCode && r.statusCode < 500) toast.error(r.error)
      else {
        setUncertain(true)
        onChanged()
      }
    } catch {
      setUncertain(true)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  const score = proposal ? gamesLabel(proposal.games) : ""
  const drawn = !!proposal && proposal.topScore === proposal.botScore
  const won = !!proposal && gamesToMyScore(proposal.games, true) > gamesToMyScore(proposal.games, false)

  return (
    <section className={TM_CARD}>
      <div className={TM_CARD_HEAD}>
        <h3 className={TM_CARD_H3}>{t("title")}</h3>
        {phase !== "edit" && (
          <span className="inline-flex items-center gap-2 text-14">
            <Icon
              aria-hidden
              name={resolved ? "check" : phase === "dispute" ? "alert" : "clock"}
              size={16}
              className={resolved ? "text-ok" : phase === "dispute" ? "text-bad" : "text-warn"}
            />
            {t(PHASE_LABEL[phase])}
          </span>
        )}
      </div>

      {offline && (
        <Banner tone="info" className="m-4">
          {t("offline")}
        </Banner>
      )}
      {!offline && uncertain && (
        <div role="status" className="grid gap-3 p-4">
          {t("checkBeforeRetry")}
          <Button onClick={onChanged}>{t("checkTable")}</Button>
        </div>
      )}
      {draftChanged && phase === "incoming" && (
        <Banner tone="info" className="m-4">
          {t("draftChanged")}
        </Banner>
      )}
      {phase === "incoming" && (
        <Banner tone="info" className="m-4">
          <b>{oppName}</b> {t("incomingInfo")}
        </Banner>
      )}

      {!resolved && (
        <div className={cn("grid gap-3 p-4", proposal && "m-4 border border-dashed border-line-2")}>
          {proposal && (
            <span
              className="px-3 py-2 text-14 font-bold"
              style={{
                backgroundImage: "repeating-linear-gradient(135deg, transparent 0 7px, var(--line) 7px 12px)",
              }}
            >
              {t("unofficial", { name: proposal.mine ? meName : oppName })}
            </span>
          )}
          {shown.map((value, i) => {
            const unavailable = !proposal && i > 0 && !games[i - 1]
            if (!value && (proposal || decisive)) return null
            return (
              <div key={i} className="grid items-center gap-2 sm:grid-cols-[auto_1fr]">
                <span className={cn(CAPTION, "text-txt-muted")}>
                  {vgc && i >= 3 ? t("sudden") : t("gameLabel", { n: i + 1 })}
                </span>
                {proposal && value === "T" ? (
                  <span>{t("verifiedDraw")}</span>
                ) : proposal ? (
                  <span className="flex items-center gap-2 text-14">
                    <Icon
                      name={value === "W" ? "check" : "x"}
                      size={18}
                      aria-hidden
                      className={value === "W" ? "text-ok" : "text-txt-muted"}
                    />
                    {t(value === "W" ? "win" : "loss")}
                  </span>
                ) : unavailable ? (
                  <span className="text-14 text-txt-dim">{t("previousGame", { n: i })}</span>
                ) : (
                  <div className={cn("grid gap-2", vgc ? "grid-cols-3" : "grid-cols-2")}>
                    {(["W", "L"] as const).map((mark) => (
                      <button
                        key={mark}
                        type="button"
                        disabled={locked}
                        aria-pressed={value === mark}
                        onClick={() => setGame(i, mark)}
                        className={cn(
                          reportPickClasses(value === mark, mark === "W" ? "win" : "loss"),
                          "min-h-11",
                        )}
                      >
                        {t(mark === "W" ? "win" : "loss")}
                      </button>
                    ))}
                    {vgc && (
                      <button
                        type="button"
                        className="min-h-11 border border-line text-13 aria-pressed:border-accent aria-pressed:font-bold"
                        disabled={locked}
                        aria-pressed={value === "T"}
                        onClick={() => setGame(i, "T")}
                      >
                        {t("verifiedDraw")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {phase === "edit" && sudden && (
        <p role="status" className="px-4 pb-4 text-14">
          {t(nGames >= 16 ? "judgeLimit" : swiss ? "suddenSwiss" : "suddenCut")}
        </p>
      )}
      {phase === "edit" && (
        <div className="flex flex-wrap items-center justify-between gap-3.5 border-t border-solid border-line bg-base px-4 py-3.5">
          <span className={cn("font-body text-14/[1.3]", decisive ? "font-bold text-txt" : "text-txt-dim")}>
            {decisive ? (wins === losses ? t("verifiedDraw") : resultText) : t("footerHint")}
          </span>
          <Button
            variant="pri"
            size="sm"
            icon="check"
            disabled={!decisive || blocked}
            onClick={() => write()}
          >
            {t("submit")}
          </Button>
        </div>
      )}

      {phase === "awaiting" && proposal && detail.judgeRequestedAt && (
        <Banner tone="info" className="m-4">
          {t("judgePaused")}
        </Banner>
      )}

      {phase === "awaiting" && proposal && !detail.judgeRequestedAt && (
        <AwaitingFoot
          expiresAt={proposal.expiresAt}
          oppName={oppName}
          mine={gamesLabel(proposal.games)}
          onExpired={onChanged}
        />
      )}

      {phase === "incoming" && proposal && (
        <div className="flex flex-wrap items-center justify-between gap-3.5 border-t border-solid border-line bg-base px-4 py-3.5">
          <span className="font-body text-14/[1.3] font-bold text-txt">{t("yourScore", { score })}</span>
          <span className="inline-flex flex-wrap gap-2.5">
            <Button variant="ghost" size="sm" icon="alert" disabled={blocked} onClick={() => write(false)}>
              {t("dispute")}
            </Button>
            <Button variant="pri" size="sm" icon="check" disabled={blocked} onClick={() => write(true)}>
              {t(drawn ? "confirmDraw" : won ? "confirmWin" : "confirmLoss", { score })}
            </Button>
          </span>
        </div>
      )}

      {phase === "verified" && (
        <Banner
          tone="ok"
          icon="check"
          className="m-4"
          title={t("verifiedScore", { score: `${myFinal}-${oppFinal}` })}
        >
          {iWon
            ? t("verifiedWin")
            : !detail.winner && myFinal === oppFinal
              ? t("verifiedDraw")
              : t("verifiedLoss")}
        </Banner>
      )}
      {phase === "dispute" && (
        <Banner tone="bad" icon="alert" className="m-4" title={t("disputeTitle")}>
          {t("disputeBody")}
        </Banner>
      )}
    </section>
  )
}

function gamesToMyScore(games: string, wins: boolean): number {
  return [...games].filter((c) => (wins ? c === "W" : c === "L")).length
}
function gamesLabel(games: string): string {
  return `${gamesToMyScore(games, true)}-${gamesToMyScore(games, false)}`
}

function AwaitingFoot({
  expiresAt,
  oppName,
  mine,
  onExpired,
}: {
  expiresAt: string
  oppName: string
  mine: string
  onExpired: () => void
}) {
  const t = useTranslations("torneos.report")
  const total = React.useRef<number | null>(null)
  const calc = React.useCallback(
    () => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
    [expiresAt],
  )
  const [left, setLeft] = React.useState(calc)
  if (total.current == null || left > total.current) total.current = Math.max(left, 1)

  React.useEffect(() => {
    setLeft(calc())
    const id = setInterval(() => {
      const v = calc()
      setLeft(v)
      if (v <= 0) {
        clearInterval(id)
        onExpired()
      }
    }, 1000)
    return () => clearInterval(id)
  }, [expiresAt])

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
  return (
    <div className="grid gap-[0.5625rem] border-t border-solid border-line bg-base px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3.5">
        <span className="font-body text-14/[1.3] font-bold text-txt">
          {t("awaitingReported", { score: mine })}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-12/none text-warn">
          <Icon name="clock" size={12} />
          {t("awaitingCountdownLabel")} <b className="font-bold">{fmt(left)}</b>
        </span>
      </div>
      <div className="h-1 overflow-hidden bg-line">
        <i
          className="block h-full bg-warn transition-[width] duration-1000 ease-linear"
          style={{ width: `${(left / (total.current || 1)) * 100}%` }}
        />
      </div>
      <p className="m-0 max-w-[68ch] font-body text-12/[1.5] text-txt-muted">
        {t("awaitingNote", { oppName })}
      </p>
    </div>
  )
}
