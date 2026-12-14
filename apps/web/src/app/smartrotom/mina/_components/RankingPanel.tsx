"use client"

import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useMinaAccount, useMinaRanking, useMinaStats } from "../_hooks/queries"
import { avatarHue } from "../_utils/format"
import { PanelBlock, PanelError, PanelLoading, PanelShell } from "./PanelShell"

const EMPTY_ICON = "M4 20h16M6 20v-6h4v6M10 20V8h4v12M14 20v-9h4v9"
const TOP = 50

function Avatar({ name }: { name: string }) {
  return (
    <span className="mn-av" aria-hidden="true" style={{ background: `hsl(${avatarHue(name)} 62% 70%)` }}>
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  )
}

/** The all-time top 50, with the player's own place pinned underneath. Public: never gated. */
export function RankingPanel() {
  const t = useTranslations("mina")
  const fmt = useFormat()
  const account = useMinaAccount()
  const ranking = useMinaRanking()
  const stats = useMinaStats()

  const entries = (ranking.data ?? []).slice(0, TOP)
  const podium = [entries[1], entries[0], entries[2]].filter(Boolean)
  const rest = entries.slice(3)

  let body: React.ReactNode
  if (ranking.isPending) {
    body = <PanelLoading />
  } else if (ranking.isError) {
    body = <PanelError onRetry={() => void ranking.refetch()} />
  } else if (entries.length === 0) {
    body = <PanelBlock icon={EMPTY_ICON} title={t("ranking.empty.title")} text={t("ranking.empty.text")} />
  } else {
    body = (
      <>
        <div className="mn-podium">
          {podium.map((entry) => {
            const place = entries.indexOf(entry) + 1
            return (
              <div key={place} className={place === 1 ? "mn-pod p1" : "mn-pod"}>
                <span className="mn-pod-n">{place}</span>
                <Avatar name={entry.username} />
                <span className="mn-pod-name" title={entry.username}>{entry.username}</span>
                <span className="mn-pod-pts">{fmt.number(entry.totalValue)}</span>
                <span className="mn-pod-g">{t("ranking.games", { count: entry.gamesPlayed })}</span>
              </div>
            )
          })}
        </div>
        {rest.length > 0 ? (
          <table className="mn-rank">
            <thead>
              <tr>
                <th scope="col" style={{ width: "12%" }}>
                  {t("ranking.cols.position")}
                </th>
                <th scope="col" style={{ width: "48%" }}>
                  {t("ranking.cols.player")}
                </th>
                <th scope="col" className="num" style={{ width: "18%" }}>
                  {t("ranking.cols.games")}
                </th>
                <th scope="col" className="num" style={{ width: "22%" }}>
                  {t("ranking.cols.points")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rest.map((entry, i) => (
                <tr key={i}>
                  <th scope="row">{i + 4}</th>
                  <td>
                    <span className="mn-pl">
                      <Avatar name={entry.username} />
                      {entry.username}
                    </span>
                  </td>
                  <td className="num">{fmt.number(entry.gamesPlayed)}</td>
                  <td className="num pts">{fmt.number(entry.totalValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </>
    )
  }

  // The player's own row. Its failure (or no standing yet) hides only this row.
  const mine = account.state === "ready" ? stats.data : undefined
  const you = mine?.ranking ?? null
  const footer = you ? (
    <div
      className="mn-you"
      role="group"
      aria-label={t("ranking.you", { rank: fmt.number(you.rank), points: fmt.number(mine!.totalValue) })}
    >
      <span className="mn-you-pos" aria-hidden="true">
        {you.rank}
      </span>
      <Avatar name={t("ranking.youLabel")} />
      <span className="mn-you-main" aria-hidden="true">
        <b>{t("ranking.youLabel")}</b>
        <span>{t("ranking.games", { count: mine!.totalGames })}</span>
      </span>
      <span className="mn-you-pts" aria-hidden="true">
        {fmt.number(mine!.totalValue)}
      </span>
    </div>
  ) : undefined

  return (
    <PanelShell panel="ranking" summary={t("ranking.summary")} footer={footer}>
      {body}
    </PanelShell>
  )
}
