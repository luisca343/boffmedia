"use client"

import { useTranslations } from "next-intl"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { ExtendedPokemonW } from "@/types/dto/pc-pokemon.dto"
import { useBattleTeams, useMons } from "../_hooks/queries"
import { useTeamView } from "../_hooks/usePcSection"
import { usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { PARTY_SIZE } from "../_utils/constants"
import { typesOf } from "../_utils/derive"
import { teamWeaknesses } from "../_utils/teamWeaknesses"
import { copyTeamForShowdown, TeamEditor } from "./TeamEditor"
import { Button, Icon, Skeleton, Sprite, TypeBadge } from "./ui"

/**
 * The Equipos section. "Equipo que llevas" (the live party) first, then the saved battle
 * teams; picking one opens its editor beside the list, or as a sheet at `pcq-699`.
 *
 * Which team the game fights with is chosen in game and the mod does not send it, so
 * nothing here says "elegido": a hint says so instead.
 */
export function BattleTeamsPanel() {
  const t = useTranslations("pc")
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)
  const { data, isLoading, error, refetch } = useBattleTeams()
  const { mons, partyError, refetchParty } = useMons()
  const { team: selected, setTeam } = useTeamView()
  const partyLock = usePcUi((s) => s.partyLock)
  const setPartyLock = usePcUi((s) => s.setPartyLock)

  const party: (Mon | null)[] = Array.from({ length: PARTY_SIZE }, () => null)
  for (const m of mons) if (m.loc.kind === "party" && m.loc.index >= 0 && m.loc.index < PARTY_SIZE) party[m.loc.index] = m
  const partyMembers = party.filter((m): m is Mon => !!m).map((m) => m.pokemon)

  if (error) {
    return (
      <div role="status" className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5 p-6 text-center">
        <Icon name="wifiOff" size={22} className="text-pc-bad" />
        <b className="text-[0.8125rem] text-pc-fg">{t("dock.unavailableTitle")}</b>
        <p className="max-w-[24rem] text-xs text-pc-fg-subtle">{t("dock.unavailableBody")}</p>
        <Button variant="neutral" size="sm" onClick={() => void refetch()}>
          {t("dock.reread")}
        </Button>
      </div>
    )
  }

  const teams = data?.teams ?? []
  const current = selected != null ? (teams[selected] ?? null) : null

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="flex min-h-0 w-[24rem] flex-none flex-col gap-3 overflow-auto p-3.5 pcq-999:w-[20rem] pcq-699:w-full">
        <p className="flex items-start gap-1.5 text-xs text-pc-fg-subtle">
          <Icon name="info" size={14} className="mt-px flex-none" />
          <span>{t("teams.hint")}</span>
        </p>

        {partyLock && (
          <div role="status" className="flex items-center gap-2 text-[0.8125rem]">
            <Icon name="info" size={16} className="flex-none text-pc-warn" />
            <span className="min-w-0 flex-1">
              <b className="font-semibold text-pc-fg">{t("dock.lockedTitle")}</b>
            </span>
            <Button
              variant="neutral"
              size="sm"
              onClick={() => {
                setPartyLock(false)
                refetchParty()
              }}
            >
              {t("dock.reread")}
            </Button>
          </div>
        )}

        <section aria-label={t("teams.live")} className="pc-glass rounded-[12px] bg-white/[.02] p-2.5">
          <div className="mb-2 flex items-center gap-2">
            <Icon name="sparkles" size={14} className="text-pc-accent" />
            <span className="min-w-0 flex-1 truncate text-[0.78125rem] font-bold text-pc-fg">{t("teams.live")}</span>
            <span className="font-pc-mono text-[0.6875rem] text-pc-fg-subtle">{partyMembers.length}/6</span>
          </div>
          {partyError ? (
            <div role="status" className="flex items-center gap-2 text-xs text-pc-bad">
              <span className="min-w-0 flex-1">{t("teams.partyError")}</span>
              <Button variant="neutral" size="sm" onClick={refetchParty}>
                {t("dock.reread")}
              </Button>
            </div>
          ) : (
            <>
              <Minis members={party.map((m) => m?.pokemon ?? null)} />
              <p className="mt-1.5 text-[0.6875rem] text-pc-fg-subtle">{t("teams.liveHint")}</p>
              <Weak members={partyMembers} speciesByDex={speciesByDex} />
            </>
          )}
        </section>

        <span className="text-[0.6875rem] font-bold uppercase tracking-[.05em] text-pc-fg-subtle">{t("teams.saved")}</span>

        {isLoading ? (
          [0, 1].map((i) => <Skeleton key={i} className="h-[5.5rem] w-full" />)
        ) : teams.length === 0 ? (
          <p className="p-2 text-center text-xs text-pc-fg-subtle">{t("team.noTeams")}</p>
        ) : (
          teams.map((team, i) => {
            const members = Array.from({ length: PARTY_SIZE }, (_, j) => (team.pokemon?.[j] ?? null) as ExtendedPokemonW | null)
            const n = members.filter(Boolean).length
            const on = selected === i
            const label = team.name || t("teams.unnamed", { n: i + 1 })
            return (
              <div
                key={team.id}
                className={`pc-glass flex items-start rounded-[12px] border p-2.5 ${on ? "border-pc-line-strong bg-pc-accent/[.13]" : "border-transparent bg-white/[.02]"}`}
              >
                <button
                  type="button"
                  aria-current={on ? "true" : undefined}
                  onClick={() => setTeam(i)}
                  className="flex min-w-0 flex-1 flex-col gap-2 text-left"
                >
                  <span className="flex items-center gap-2">
                    <span className="flex h-5 w-5 flex-none items-center justify-center rounded-md bg-white/[.06] font-pc-mono text-[0.6875rem] font-bold text-pc-fg-muted">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[0.78125rem] font-bold text-pc-fg">{label}</span>
                    <span className="flex-none font-pc-mono text-[0.6875rem] text-pc-fg-subtle">{n}/6</span>
                  </span>
                  <Minis members={members} />
                </button>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  disabled={n === 0}
                  aria-label={t("teams.copyLabel", { name: label })}
                  title={t("teams.copyShowdown")}
                  onClick={() => void copyTeamForShowdown(members, t("teams.copied"), t("teams.copyError"))}
                >
                  <Icon name="copy" size={14} />
                </Button>
              </div>
            )
          })
        )}
      </div>

      <div
        className={`min-h-0 min-w-0 flex-1 border-l border-pc-line pcq-699:absolute pcq-699:inset-0 pcq-699:z-20 pcq-699:border-l-0 pcq-699:bg-pc-bg ${current ? "" : "pcq-699:hidden"}`}
      >
        {current && selected != null ? (
          <TeamEditor key={current.id} team={current} index={selected} onClose={() => setTeam(null)} />
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-pc-fg-subtle">{t("teams.pickTeam")}</div>
        )}
      </div>
    </div>
  )
}

function Minis({ members }: { members: (ExtendedPokemonW | null)[] }) {
  return (
    <span className="grid grid-cols-6 gap-1">
      {members.map((p, i) => (
        <span key={i} className="pc-slot pc-slot-empty !cursor-default">
          {p && (
            <span className="absolute inset-0 flex items-center justify-center">
              <Sprite dex={p.dex} form={p.form} palette={p.palette} className="h-[86%] w-[86%]" />
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

function Weak({ members, speciesByDex }: { members: ExtendedPokemonW[]; speciesByDex: Parameters<typeof typesOf>[1] }) {
  const t = useTranslations("pc")
  if (members.length === 0) return null
  const weak = teamWeaknesses(members.map((p) => typesOf(p, speciesByDex)))
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[0.6875rem] font-bold uppercase tracking-[.05em] text-pc-fg-subtle">{t("teams.weaknesses")}</span>
      {weak.length === 0 ? (
        <span className="text-xs text-pc-fg-subtle">{t("teams.noWeaknesses")}</span>
      ) : (
        weak.map((w) => (
          <span key={w.type} className="inline-flex items-center gap-1">
            <TypeBadge type={w.type} size="sm" />
            <span className="font-pc-mono text-[0.6875rem] text-pc-fg-muted">×{w.count}</span>
          </span>
        ))
      )}
    </div>
  )
}
