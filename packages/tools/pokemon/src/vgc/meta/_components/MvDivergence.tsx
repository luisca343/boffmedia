"use client"

import { useMemo, useState } from "react"
import { useVgcRichT, useVgcT } from "../../i18n";
import { Badge, Icon, Empty, SkeletonStack } from "@boffmedia/ui"
import { DkTable, DkSprite } from "@boffmedia/ui/datakit"
import { spriteUrl, handleSpriteError } from "../../tracker-core/types"
import type { DivergenceResult, PokeData } from "../_lib/meta-types"

interface MvDivergenceProps {
  result: DivergenceResult | null
  pokeMap: Record<string, PokeData>
  loading?: boolean
}

export function MvDivergence({ result, pokeMap, loading }: MvDivergenceProps) {
  const t = useVgcT("meta")
  const tRich = useVgcRichT("meta")
  const [sortKey, setSortKey] = useState("delta")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")

  const onSort = (k: string) => {
    if (k === sortKey) setSortDir((d) => (d === "desc" ? "asc" : "desc"))
    else {
      setSortKey(k)
      setSortDir("desc")
    }
  }

  const sorted = useMemo(() => {
    if (!result) return []
    const sign = sortDir === "desc" ? -1 : 1
    return [...result.rows].sort((a, b) => {
      if (sortKey === "ladder") return sign * (a.ladder - b.ladder)
      if (sortKey === "tournament") return sign * (a.tournament - b.tournament)
      return sign * (a.absDelta - b.absDelta)
    })
  }, [result, sortKey, sortDir])

  if (loading) {
    return (
      <div className="grid content-start gap-3">
        <SkeletonStack rows={12} h={40} />
      </div>
    )
  }

  if (!result || result.rows.length === 0) {
    return <Empty size="panel" icon="chart" title={t("divergence.emptyTitle")} description={t("divergence.selectTournament")} />
  }

  return (
    <div className="grid content-start gap-3">
      <div className="flex flex-wrap items-center gap-[0.5625rem] border border-solid border-line bg-panel px-3 py-[0.5625rem] font-mono text-12 leading-[1.5] text-txt-muted">
        <Icon name="info" size={13} className="flex-none text-info" />
        <span>
          {tRich("divergence.note", {
            format: result.ladderFormat,
            month: result.ladderMonth,
            b: (chunks) => <b className="text-txt">{chunks}</b>,
          })}
        </span>
        <span className="ml-auto text-txt-dim">{t("divergence.rowCount", { count: result.rowCount })}</span>
      </div>

      <DkTable
        minWidth="640px"
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={onSort}
        aria-label={t("aria.divergence")}
        columns={[
          { key: "n", label: "#", w: 44 },
          { key: "pk", label: t("divergence.col.pokemon") },
          { key: "ladder", label: t("divergence.col.ladder"), w: 100, align: "right", sortable: true },
          { key: "tournament", label: t("divergence.col.tournament"), w: 100, align: "right", sortable: true },
          { key: "delta", label: "Δ", w: 84, align: "right", sortable: true },
          { key: "badge", label: "", w: 150 },
        ]}
      >
        <tbody>
          {sorted.map((row, i) => {
            const p = pokeMap[row.id]
            const displayName = p?.name ?? row.name ?? row.id
            const pos = row.delta > 0
            return (
              <tr key={row.id}>
                <td className="mono text-txt-dim">{i + 1}</td>
                <td>
                  <span className="inline-flex items-center gap-[0.5625rem] font-semibold">
                    <DkSprite src={spriteUrl(displayName)} alt={displayName} size={34} onError={handleSpriteError} />
                    <span className="text-12">{displayName}</span>
                  </span>
                </td>
                <td className="mono text-right text-txt-muted">{row.ladder.toFixed(1)}%</td>
                <td className="mono text-right text-txt-muted">{row.tournament.toFixed(1)}%</td>
                <td className="mono text-right font-bold" style={{ color: pos ? "var(--warn)" : "var(--info)" }}>
                  {pos ? "+" : ""}
                  {row.delta.toFixed(1)}%
                </td>
                <td>
                  {row.badge === "ladder-trap" && (
                    <Badge tone="info">{t("divergence.badges.ladderTrap")}</Badge>
                  )}
                  {row.badge === "tournament-staple" && (
                    <Badge tone="warn">{t("divergence.badges.tournamentStaple")}</Badge>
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
