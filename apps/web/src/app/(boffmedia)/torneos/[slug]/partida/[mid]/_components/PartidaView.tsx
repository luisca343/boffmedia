"use client"

import * as React from "react"
import { useVisiblePoll } from "@/hooks/useVisiblePoll"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { use } from "react"
import { useTranslations } from "next-intl"
import { Button, toast, CAPTION_11, Empty, ErrorState, LoadingState } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import {
  TmRoundHeader,
  TmOpponentCard,
  TmTeamsheet,
  type TmPlayer,
} from "@/components/boffmedia/ui/tournaments"
import {
  TournamentsService,
  type TnCompetitorApi,
  type TnMatchDetailApi,
  type TnMatchSideRecordApi,
  type TnMonApi,
} from "@/services/api/boffmedia/tournamentsService"
import { LiveReportPanel } from "../_components/LiveReportPanel"
import { LiveMatchChat } from "../_components/LiveMatchChat"
import { MyTeamsheetCard } from "../_components/MyTeamsheetCard"
import { SpectatorSummary } from "../_components/SpectatorSummary"

function toPlayer(
  c: TnCompetitorApi | null,
  record: TnMatchSideRecordApi | null,
  mons?: TnMonApi[] | null,
): TmPlayer | null {
  if (!c) return null
  return {
    id: c.id,
    kind: c.kind,
    name: c.name,
    tag: c.tag ?? c.name,
    flag: c.flag ?? undefined,
    country: c.country ?? undefined,
    hue: c.hue ?? undefined,
    w: record?.w ?? 0,
    l: record?.l ?? 0,
    d: record?.d ?? 0,
    pts: record?.pts ?? 0,
    _pk: mons?.map((m) => ({
      slot: m.slot,
      dex: m.dex,
      name: m.name,
      item: m.item ?? "—",
      ability: m.ability,
      tera: m.tera ?? "—",
      moves: m.moves,
    })),
  }
}

export function PartidaView({
  params,
}: {
  params: Promise<{ slug: string; mid: string }>
}) {
  const t = useTranslations("torneos")
  const { slug, mid } = use(params)
  const query = useSearchParams()
  const back = new URLSearchParams()
  for (const key of ["phase", "round"]) {
    const n = Number(query.get(key))
    if (Number.isSafeInteger(n) && n > 0) back.set(key, String(n))
  }
  const tournamentHref = `/torneos/${slug}${back.size ? "?" + back : ""}`
  const matchId = Number(mid)
  const [detail, setDetail] = React.useState<TnMatchDetailApi | null>(null)
  const [loading, setLoading] = React.useState(true)
  // null = last fetch fine; "missing" = the API said 404; "failed" = anything else.
  const [failure, setFailure] = React.useState<null | "missing" | "failed">(null)

  const refetch = React.useCallback(async () => {
    try {
      const r = await TournamentsService.getMatchDetail(slug, matchId)
      if (r.success && r.data) {
        setDetail(r.data)
        setFailure(null)
      } else {
        // A failed poll keeps the last good detail on screen; the failure only
        // takes over the page when there is nothing to show.
        setFailure(r.statusCode === 404 ? "missing" : "failed")
      }
    } catch {
      setFailure("failed")
    } finally {
      setLoading(false)
    }
  }, [slug, matchId])

  React.useEffect(() => {
    refetch()
  }, [refetch])

  // Poll while the match is open so the rival's proposal/verdict shows up.
  const open = detail != null && detail.status !== "completed" && detail.status !== "bye"
  useVisiblePoll(refetch, 10000, open)

  if (loading) {
    return (
      <div className="wrap py-24">
        <LoadingState size="page" />
      </div>
    )
  }
  if (!detail) {
    return (
      <main className="wrap py-16">
        {failure === "failed" ? (
          <ErrorState title={t("match.loadError")} onRetry={() => refetch()}>
            <Button variant="ghost" icon="back" href={tournamentHref}>
              {t("match.backToTournament")}
            </Button>
          </ErrorState>
        ) : (
          <Empty icon="sword" title={t("match.notFound")}>
            <Button variant="pri" icon="back" href={tournamentHref}>
              {t("match.backToTournament")}
            </Button>
          </Empty>
        )}
      </main>
    )
  }

  const isPlayer = detail.viewerRole === "top" || detail.viewerRole === "bot"
  const meSide = detail.viewerRole === "top" ? detail.top : detail.bot
  const oppSide = detail.viewerRole === "top" ? detail.bot : detail.top
  const opp = toPlayer(
    oppSide,
    detail.viewerRole === "top" ? detail.botRecord : detail.topRecord,
    detail.opponentTeamsheet,
  )

  return (
    <main className="wrap py-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href={tournamentHref}
          className={cn(CAPTION_11, "inline-flex min-h-6 items-center text-txt-dim transition-colors hover:text-accent-bright focus-ring")}
        >
          ← {detail.tournamentName}
        </Link>
        <Button size="sm" href={`/marcador/${encodeURIComponent(slug)}/${matchId}`}>{t("report.publicView")}</Button>
        <Button size="sm" onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href)
            toast.success(t("match.copiedUrl"))
          } catch {
            toast.error(t("match.copyFailed"))
          }
        }}>{t("match.copyUrl")}</Button>
      </div>

      <div className="mx-auto grid max-w-[58.75rem] grid-cols-1 gap-3.5 [overflow-wrap:anywhere]">
        <TmRoundHeader
          comp={{ title: detail.tournamentName }}
          roundNo={detail.roundNumber}
          tableNo={detail.position + 1}
          status={detail.status === "completed" || detail.status === "bye" ? "final" : "playing"}
          bestOf={detail.bestOf}
          scheduledAt={detail.scheduledAt}
        />

        {isPlayer && opp ? (
          <>
            <TmOpponentCard opp={opp} />
            <LiveReportPanel detail={detail} meName={meSide?.name ?? t("match.meFallback")} oppName={opp.name} onChanged={refetch} />
            <LiveMatchChat detail={detail} onChanged={refetch} />
            {opp._pk?.length ? (
              <TmTeamsheet opp={opp} onCalc={() => window.open("https://calc.pokemonshowdown.com", "_blank")} />
            ) : null}
            <MyTeamsheetCard mons={detail.viewerTeamsheet} />
          </>
        ) : (
          <SpectatorSummary detail={detail} showChat={detail.viewerRole === "admin"} onChanged={refetch} />
        )}
      </div>
    </main>
  )
}
