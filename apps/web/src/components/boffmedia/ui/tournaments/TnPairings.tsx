"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { TnEntrant } from "./TnEntrant"
import type { TnMatch } from "./tournaments-util"
import { CAPTION, CAPTION_11, Seg } from "@boffmedia/ui"
import { DkTable } from "@/components/boffmedia/ui/tools/datakit"

export interface TnPairingRound {
  round: number
  matches: TnMatch[]
}

/**
 * Swiss / league round pairings as a table (Mesa · local · resultado ·
 * visitante) — far clearer than the elimination bracket layout. A round
 * selector defaults to the latest round; a single round hides it.
 */
export function TnPairings({ rounds }: { rounds: TnPairingRound[] }) {
  const t = useTranslations("torneos.pairings")
  const valid = rounds.filter((r) => r.matches.length > 0)
  const [sel, setSel] = React.useState<number | null>(null)
  if (valid.length === 0) return null

  const active = valid.find((r) => r.round === sel) ?? valid[valid.length - 1]

  return (
    <div className="grid gap-3">
      {valid.length > 1 && (
        <Seg
          size="sm"
          value={String(active.round)}
          onChange={(v) => setSel(Number(v))}
          aria-label={t("roundAriaLabel")}
          options={valid.map((r) => ({ value: String(r.round), label: t("roundOption", { round: r.round }) }))}
        />
      )}
      <DkTable
        columns={[
          { key: "table", label: t("colTable"), w: 48, align: "center" },
          { key: "home", label: t("colHome"), align: "right" },
          { key: "result", label: t("colResult"), w: 80, align: "center" },
          { key: "away", label: t("colAway"), align: "left" },
        ]}
      >
        <tbody>
          {active.matches.map((m, i) => {
            const bye = m.bot == null
            const topWin = m.winner != null && m.winner === m.top
            const botWin = m.winner != null && m.winner === m.bot
            return (
              <tr key={i}>
                <td className="mono text-center text-txt-dim">{i + 1}</td>
                <td className="text-right">
                  <span className="inline-flex justify-end">
                    <TnEntrant c={m.top} align="right" win={topWin} lose={botWin} compact />
                  </span>
                </td>
                <td className="text-center">
                  <ScoreCell m={m} bye={bye} />
                </td>
                <td>
                  {bye ? (
                    <span className={cn(CAPTION_11, "text-txt-dim")}>{t("bye")}</span>
                  ) : (
                    <TnEntrant c={m.bot} align="left" win={botWin} lose={topWin} compact />
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </DkTable>
    </div>
  )
}

function ScoreCell({ m, bye }: { m: TnMatch; bye: boolean }) {
  const t = useTranslations("torneos.pairings")
  const tEntrant = useTranslations("torneos.entrant")
  if (bye) return <span className="font-mono text-11 font-bold text-ok">{tEntrant("bye")}</span>
  if (m.status === "final") {
    return (
      <span className="whitespace-nowrap font-mono text-13 font-bold tabular-nums">
        <span className={m.winner === m.top ? "text-accent-bright" : "text-txt-muted"}>{m.g1 ?? 0}</span>
        <i className="px-0.5 not-italic text-txt-dim">–</i>
        <span className={m.winner === m.bot ? "text-accent-bright" : "text-txt-muted"}>{m.g2 ?? 0}</span>
      </span>
    )
  }
  if (m.status === "playing")
    return <span className={cn(CAPTION, "text-warn")}>{t("playing")}</span>
  return <span className="font-mono text-11 text-txt-dim">{t("vs")}</span>
}
