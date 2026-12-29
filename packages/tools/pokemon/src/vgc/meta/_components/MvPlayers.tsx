"use client"

import { useCallback, useMemo, useState } from "react"
import { useVgcT } from "../../i18n";
import { Icon, Badge, Button, ToolSearch, CopyButton, Empty, SkeletonStack } from "@boffmedia/ui"
import { DkTable, DkTeam } from "@boffmedia/ui/datakit"
import { spriteUrl, handleSpriteError } from "../../tracker-core/types"
import type { PlayerEntry, TeamSlot } from "../_lib/meta-types"
import { MvTeamGrid } from "./MvTeams"

interface MvPlayersProps {
  players: PlayerEntry[]
  loading?: boolean
  onFetchTeam?: (slug: string) => Promise<{ team: TeamSlot[]; rawText: string } | null>
}

export function MvPlayers({ players, loading, onFetchTeam }: MvPlayersProps) {
  const t = useVgcT("meta")
  const [q, setQ] = useState("")
  const [open, setOpen] = useState<string | null>(null)
  const [teamCache, setTeamCache] = useState(new Map<string, { team: TeamSlot[]; rawText: string }>())
  const [pending, setPending] = useState(new Set<string>())

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return term ? players.filter((p) => p.name.toLowerCase().includes(term)) : players
  }, [players, q])

  const handleExpand = useCallback(
    async (slug: string) => {
      if (open === slug) {
        setOpen(null)
        return
      }
      setOpen(slug)
      if (!onFetchTeam || teamCache.has(slug) || pending.has(slug)) return
      setPending(prev => new Set(prev).add(slug))
      try {
        const team = await onFetchTeam(slug)
        if (team) setTeamCache(prev => new Map(prev).set(slug, team))
      } finally {
        setPending(prev => {
          const next = new Set(prev)
          next.delete(slug)
          return next
        })
      }
    },
    [open, onFetchTeam, teamCache, pending],
  )

  const resolve = (p: PlayerEntry) => {
    const cached = teamCache.get(p.slug)
    return cached ? { ...p, team: cached.team, rawText: cached.rawText } : p
  }

  return (
    <div className="grid content-start gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <ToolSearch size="sm" value={q} onChange={setQ} placeholder={t("standings.search")} className="min-w-[min(17.5rem,100%)]" />
        <span className="flex-1" />
        <Badge tone="neutral">
          <Icon name="users" size={12} />
          {t("standings.count", { count: rows.length })}
        </Badge>
      </div>

      {loading ? (
        <SkeletonStack rows={10} h={48} />
      ) : rows.length === 0 ? (
        <Empty size="panel" icon="search" title={t("sidebar.noResults")} description={t("empty.noPlayer", { q })}>
          <Button size="sm" onClick={() => setQ("")}>{t("empty.clear")}</Button>
        </Empty>
      ) : (
        <DkTable
          minWidth="640px"
          aria-label={t("aria.standings")}
          columns={[
            { key: "n", label: t("standings.col.rank"), w: 52 },
            { key: "player", label: t("standings.col.player") },
            { key: "rec", label: t("standings.col.record"), w: 92 },
            { key: "team", label: t("standings.col.team"), w: 220 },
          ]}
        >
          <tbody>
            {rows.map((p) => {
              const expanded = open === p.slug
              const player = resolve(p)
              const isLoading = pending.has(p.slug)
              return (
                <PlayerRows
                  key={p.slug}
                  player={player}
                  expanded={expanded}
                  loading={isLoading}
                  onToggle={() => handleExpand(p.slug)}
                  copyLabel={t("detail.copyPaste")}
                  copiedLabel={t("detail.copied")}
                  loadingLabel={t("standings.teamLoading")}
                  emptyLabel={t("standings.teamEmpty")}
                />
              )
            })}
          </tbody>
        </DkTable>
      )}
    </div>
  )
}

function PlayerRows({
  player,
  expanded,
  loading,
  onToggle,
  copyLabel,
  copiedLabel,
  loadingLabel,
  emptyLabel,
}: {
  player: PlayerEntry
  expanded: boolean
  loading: boolean
  onToggle: () => void
  copyLabel: string
  copiedLabel: string
  loadingLabel: string
  emptyLabel: string
}) {
  const t = useVgcT("meta")
  return (
    <>
      <tr>
        <td className="mono text-txt-dim">{player.placing != null && player.placing > 0 ? player.placing : "-"}</td>
        <td>
          <button type="button" aria-expanded={expanded} aria-label={t("a11y.expandPlayer", { name: player.name })} onClick={onToggle} className="focus-ring inline-flex min-h-6 cursor-pointer items-center gap-[0.5625rem] border-0 bg-transparent p-0 text-left font-body text-12 font-semibold text-inherit">
            <Icon
              name="chevron"
              size={13}
              className="text-txt-dim transition-transform duration-fast ease-std"
              style={{ transform: expanded ? "rotate(180deg)" : "rotate(-90deg)" }}
            />
            {player.name}
          </button>
        </td>
        <td className="mono">{player.record}</td>
        <td>
          <DkTeam size={32} slots={player.team.slice(0, 6).map((s) => ({ name: s.name, src: spriteUrl(s.name), onError: handleSpriteError }))} />
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={4} className="!bg-base-2 !px-4 !py-[0.875rem]">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-6 font-mono text-12 text-txt-dim">
                <Icon name="refresh" size={14} className="animate-spin motion-reduce:animate-none" />
                {loadingLabel}
              </div>
            ) : player.team.length > 0 ? (
              <>
                <div className="mb-[0.625rem] flex justify-end">
                  <CopyButton text={player.rawText} label={copyLabel} copiedLabel={copiedLabel} />
                </div>
                <MvTeamGrid team={player.team} />
              </>
            ) : (
              <p className="py-4 text-center font-mono text-12 text-txt-dim">{emptyLabel}</p>
            )}
          </td>
        </tr>
      )}
    </>
  )
}
