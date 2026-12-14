"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useMinaAccount, useMinaHistoryPages, useMinaStats } from "../_hooks/queries"
import { useStartRound } from "../_hooks/useRound"
import { HISTORY_PAGE_SIZE, mergePages } from "../_utils/panels"
import { ItemIcon } from "./ItemIcon"
import { PanelBlock, PanelError, PanelGate, PanelLoading, PanelShell } from "./PanelShell"

const EMPTY_ICON = "M4 20 14 10M9 5c5-2 9 0 11 5M14 10l2 2"

/** Every round the player has banked, newest first. */
export function HistorialPanel() {
  const t = useTranslations("mina")
  const fmt = useFormat()
  const account = useMinaAccount()
  const history = useMinaHistoryPages()
  const stats = useMinaStats()
  const startRound = useStartRound()

  const rounds = useMemo(() => mergePages(history.data?.pages ?? [], HISTORY_PAGE_SIZE), [history.data])
  // A failed «more» keeps the rounds already listed; a failed first load has none to keep.
  const pageFailed = history.isFetchNextPageError

  const dash = t("historial.stats.none")
  const s = stats.data
  const cells: { key: string; value: string }[] = [
    { key: "games", value: s ? fmt.number(s.totalGames) : dash },
    { key: "points", value: s ? fmt.number(s.totalValue) : dash },
    { key: "avg", value: s ? fmt.number(Math.round(s.averageValue)) : dash },
    { key: "rank", value: s?.ranking ? fmt.number(s.ranking.rank) : dash },
  ]

  let body: React.ReactNode
  if (account.state === "signedOut" || account.state === "unlinked") {
    body = <PanelGate kind={account.state} />
  } else if (account.state === "loading" || history.isPending) {
    body = <PanelLoading />
  } else if (history.isError && !pageFailed) {
    body = <PanelError onRetry={() => void history.refetch()} />
  } else if (rounds.length === 0) {
    body = (
      <PanelBlock
        icon={EMPTY_ICON}
        title={t("historial.empty.title")}
        text={t("historial.empty.text")}
        action={
          <button type="button" className="mn-btn pri" disabled={startRound.blocked !== null} onClick={() => startRound.start()}>
            {t("historial.empty.cta")}
          </button>
        }
      />
    )
  } else {
    body = (
      <>
        <div className="mn-stats">
          {cells.map((cell) => (
            <div key={cell.key} className="mn-stat">
              <span>{t(`historial.stats.${cell.key}`)}</span>
              <b>{cell.value}</b>
            </div>
          ))}
        </div>
        <ol className="mn-rounds">
        {rounds.map((round) => (
          <li key={round.gameId} className="mn-round">
            <div className="mn-round-when">
              <b>{fmt.date(round.date, { day: "numeric", month: "short" })}</b>
              <span>{fmt.time(round.date, { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
            <div className="mn-round-finds">
              {round.finds.map((find, i) => (
                <span key={`${find.itemId}-${i}`} className="mn-find" title={find.name}>
                  <ItemIcon itemId={find.itemId} name={find.name} />
                  <span className="mn-find-n" aria-hidden="true">
                    {find.name}
                  </span>
                </span>
              ))}
              {round.finds.length === 0 ? <span className="mn-muted">{t("historial.noFinds")}</span> : null}
            </div>
            <div className={round.points > 0 ? "mn-round-pts" : "mn-round-pts zero"}>
              {round.points > 0 ? t("historial.points", { points: fmt.number(round.points) }) : fmt.number(0)}
            </div>
          </li>
        ))}
        </ol>
        {pageFailed ? (
          <div className="mn-muted" role="alert">
            {t("historial.pageError.title")}
            <button type="button" className="mn-btn mn-more" onClick={() => void history.fetchNextPage()}>
              {t("historial.pageError.retry")}
            </button>
          </div>
        ) : history.hasNextPage ? (
          <button type="button" className="mn-btn mn-more" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
            {t("historial.more")}
          </button>
        ) : null}
      </>
    )
  }

  return (
    <PanelShell panel="historial" summary={t("historial.summary")}>
      {body}
    </PanelShell>
  )
}
