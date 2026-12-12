"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { BattleTeam } from "@/types/dto/battle-team.dto"
import type { ExtendedPokemonW } from "@/types/dto/pc-pokemon.dto"
import { usePcNames } from "../_hooks/usePcNames"
import { useBattleTeams, useMons, useUpdateBattleTeam, type TeamSlotChange, type TeamSlotResult } from "../_hooks/queries"
import { usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { PARTY_SIZE } from "../_utils/constants"
import { copyToClipboard } from "../_utils/clipboard"
import { prettyItem, typesOf } from "../_utils/derive"
import { showdownText } from "../_utils/showdown"
import { teamWeaknesses } from "../_utils/teamWeaknesses"
import { Button, Icon, Input, Modal, Sprite, toast, TypeBadge } from "./ui"

/** What a slot will hold once saved: what the server has, nothing, or a Pokémon picked from storage. */
type Draft = { t: "keep" } | { t: "clear" } | { t: "put"; mon: Mon }

const KEEP: Draft = { t: "keep" }

/** The game's own coordinates for a Pokémon: the party is box -1. */
const sourceOf = (m: Mon) =>
  m.loc.kind === "party" ? { box: -1, slot: m.loc.index } : { box: m.loc.box ?? 0, slot: m.loc.index }

export async function copyTeamForShowdown(
  members: (ExtendedPokemonW | null)[],
  ok: string,
  fail: string,
): Promise<void> {
  const text = await showdownText(members.filter((p): p is ExtendedPokemonW => !!p)).catch(() => "")
  if (text && (await copyToClipboard(text))) toast(ok, "success")
  else toast(fail, "error")
}

export interface TeamEditorProps {
  team: BattleTeam
  index: number
  /** Narrow layouts show the editor as a sheet; this closes it. */
  onClose: () => void
}

/**
 * Edits one saved team: place a Pokémon from a box or the party, remove one, clear the
 * whole team, then save. The mod has no bulk route, so a save is one call per changed slot
 * and the result list says which landed; failed slots stay in the draft for a retry.
 */
export function TeamEditor({ team, index, onClose }: TeamEditorProps) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)
  const partyLock = usePcUi((s) => s.partyLock)
  const setPartyLock = usePcUi((s) => s.setPartyLock)
  const { refetchParty } = useMons()
  const teams = useBattleTeams()
  const save = useUpdateBattleTeam()

  const [drafts, setDrafts] = useState<Draft[]>(() => Array.from({ length: PARTY_SIZE }, () => KEEP))
  const [picking, setPicking] = useState<number | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [results, setResults] = useState<TeamSlotResult[] | null>(null)

  const saved = useMemo(() => Array.from({ length: PARTY_SIZE }, (_, i) => (team.pokemon?.[i] ?? null) as ExtendedPokemonW | null), [team])
  const members = drafts.map((d, i) => (d.t === "keep" ? saved[i] : d.t === "clear" ? null : d.mon.pokemon))
  const count = members.filter(Boolean).length
  const dirtyCount = drafts.filter((d) => d.t !== "keep").length
  const failed = results?.filter((r) => !r.ok) ?? []

  const weak = useMemo(
    () => teamWeaknesses(members.filter((p): p is ExtendedPokemonW => !!p).map((p) => typesOf(p, speciesByDex))),
    [drafts, saved, speciesByDex],
  )

  const setDraft = (i: number, d: Draft) => setDrafts((all) => all.map((x, j) => (j === i ? d : x)))
  const remove = (i: number) => setDraft(i, saved[i] ? { t: "clear" } : KEEP)

  const clearAll = () => {
    setDrafts(saved.map((p) => (p ? { t: "clear" } : KEEP)))
    setConfirmClear(false)
  }

  const onSave = async () => {
    const changes: TeamSlotChange[] = []
    drafts.forEach((d, i) => {
      if (d.t === "put") changes.push({ teamSlot: i, pokemon: sourceOf(d.mon) })
      else if (d.t === "clear") changes.push({ teamSlot: i, pokemon: null })
    })
    if (changes.length === 0) return
    try {
      const res = await save.mutateAsync({ name: team.name, changes })
      setResults(res)
      await teams.refetch()
      // What saved is now what the server holds; what failed stays as drafted, for a retry.
      setDrafts((all) => all.map((d, i) => (res.some((r) => r.teamSlot === i && r.ok) ? KEEP : d)))
      if (res.every((r) => r.ok)) toast(t("teams.savedOk"), "success")
    } catch {
      toast(t("teams.saveError"), "error")
    }
  }

  const discard = () => {
    setDrafts(Array.from({ length: PARTY_SIZE }, () => KEEP))
    setResults(null)
    setConfirmClear(false)
  }

  const reason = (r: TeamSlotResult) =>
    r.status === 409 ? t("teams.failNoPokemon") : r.status === 503 ? t("teams.failUnavailable") : t("teams.failGeneric")

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 border-b border-pc-line px-3.5 py-2.5">
        <Button variant="ghost" size="sm" iconOnly aria-label={t("common.close")} onClick={onClose} className="hidden pcq-699:inline-flex">
          <Icon name="x" size={16} />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-pc-display text-[0.9375rem] font-bold text-pc-fg">
            {team.name || t("teams.unnamed", { n: index + 1 })}
          </h2>
          <span className="font-pc-mono text-[0.6875rem] text-pc-fg-subtle">{t("teams.members", { count })}</span>
        </div>
        <Button
          variant="neutral"
          size="sm"
          disabled={count === 0}
          onClick={() => void copyTeamForShowdown(members, t("teams.copied"), t("teams.copyError"))}
        >
          <Icon name="copy" size={14} />
          {t("teams.copyShowdown")}
        </Button>
        {confirmClear ? (
          <span className="flex items-center gap-1.5">
            <Button variant="bad" size="sm" onClick={clearAll}>
              {t("teams.clearConfirm")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
              {t("common.cancel")}
            </Button>
          </span>
        ) : (
          <Button variant="ghost" size="sm" disabled={count === 0} onClick={() => setConfirmClear(true)}>
            {t("teams.clear")}
          </Button>
        )}
      </div>

      {partyLock ? (
        <div role="status" className="m-3.5 flex items-center gap-2.5 text-[0.8125rem]">
          <Icon name="info" size={16} className="flex-none text-pc-warn" />
          <div className="min-w-0 flex-1">
            <b className="font-semibold text-pc-fg">{t("dock.lockedTitle")}</b>
            <span className="text-pc-fg-muted"> {t("dock.lockedBody")}</span>
          </div>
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
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3.5">
          <div className="grid grid-cols-2 gap-2 pcq-699:grid-cols-1">
            {members.map((p, i) => (
              <div key={i} className="pc-glass flex min-h-[4.5rem] items-center gap-2.5 rounded-[12px] bg-white/[.02] p-2">
                {p ? (
                  <>
                    <Sprite dex={p.dex} form={p.form} palette={p.palette} className="h-12 w-12 flex-none" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-baseline gap-1.5">
                        <b className="truncate text-[0.8125rem] text-pc-fg">{names.pokemonName(p)}</b>
                        <span className="flex-none font-pc-mono text-[0.6875rem] text-pc-fg-subtle">{t("dock.level", { level: p.level })}</span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1">
                        {typesOf(p, speciesByDex).map((ty) => (
                          <TypeBadge key={ty} type={ty} size="sm" />
                        ))}
                        {p.item && <span className="truncate text-[0.6875rem] text-pc-fg-subtle">{prettyItem(p.item)}</span>}
                      </span>
                      {drafts[i].t === "put" && <span className="text-[0.6875rem] font-semibold text-pc-accent">{t("teams.pending")}</span>}
                    </div>
                    <Button variant="ghost" size="sm" iconOnly aria-label={t("teams.remove", { name: names.pokemonName(p) })} onClick={() => remove(i)}>
                      <Icon name="x" size={14} />
                    </Button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPicking(i)}
                    aria-label={t("teams.addLabel", { n: i + 1 })}
                    className="flex h-full min-h-[3.5rem] w-full items-center justify-center gap-1.5 rounded-pc-sm border border-dashed border-pc-line-strong text-[0.78125rem] font-semibold text-pc-fg-muted hover:bg-white/[.04]"
                  >
                    <Icon name="plus" size={14} />
                    {t("teams.add")}
                  </button>
                )}
              </div>
            ))}
          </div>

          {count > 0 && (
            <div>
              <span className="text-[0.6875rem] font-bold uppercase tracking-[.05em] text-pc-fg-subtle">{t("teams.weaknesses")}</span>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
            </div>
          )}

          {results && (
            <div role="status" className="rounded-pc-sm border border-pc-line-strong p-2.5 text-xs">
              <b className="text-pc-fg">{failed.length ? t("teams.resultPartial") : t("teams.resultAll")}</b>
              <ul className="mt-1 flex flex-col gap-0.5">
                {results.map((r) => (
                  <li key={r.teamSlot} className={r.ok ? "text-pc-green" : "text-pc-bad"}>
                    {r.ok
                      ? t("teams.slotSaved", { n: r.teamSlot + 1 })
                      : t("teams.slotFailed", { n: r.teamSlot + 1, reason: reason(r) })}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {dirtyCount > 0 && !partyLock && (
        <div role="status" className="flex flex-none items-center gap-2 border-t border-pc-line px-3.5 py-2.5">
          <b className="text-[0.8125rem] text-pc-fg">{t("teams.unsaved")}</b>
          <span className="min-w-0 flex-1 truncate text-xs text-pc-fg-subtle">{t("teams.unsavedHint", { count: dirtyCount })}</span>
          <Button variant="ghost" size="sm" disabled={save.isPending} onClick={discard}>
            {t("teams.discard")}
          </Button>
          <Button variant="accent" size="sm" loading={save.isPending} onClick={() => void onSave()}>
            {failed.length ? t("teams.retry") : t("teams.save")}
          </Button>
        </div>
      )}

      {picking != null && (
        <MonPicker
          onClose={() => setPicking(null)}
          onPick={(mon) => {
            setDraft(picking, { t: "put", mon })
            setPicking(null)
          }}
        />
      )}
    </div>
  )
}

const PICK_LIMIT = 60

/** Any Pokémon in a box or the party, found by name. */
function MonPicker({ onClose, onPick }: { onClose: () => void; onPick: (m: Mon) => void }) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const { mons } = useMons()
  const [q, setQ] = useState("")

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = needle
      ? mons.filter((m) => `${names.pokemonName(m.pokemon)} ${m.pokemon.species} ${m.pokemon.dex}`.toLowerCase().includes(needle))
      : mons
    return list.slice(0, PICK_LIMIT)
  }, [mons, q, names.ready])

  return (
    <Modal onClose={onClose} title={t("teams.pickTitle")} icon="boxes" width={520}>
      <div className="flex flex-col gap-2.5 p-3.5">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("filters.searchPlaceholder")}
          aria-label={t("topbar.searchAriaLabel")}
        />
        <div className="grid max-h-[24rem] grid-cols-2 gap-1.5 overflow-auto">
          {shown.map((m) => (
            <button
              key={`${m.loc.kind}-${m.loc.box ?? "p"}-${m.loc.index}`}
              type="button"
              onClick={() => onPick(m)}
              className="flex items-center gap-2 rounded-pc-sm border border-transparent p-1.5 text-left hover:border-pc-line-strong hover:bg-white/[.04]"
            >
              <Sprite dex={m.pokemon.dex} form={m.pokemon.form} palette={m.pokemon.palette} className="h-9 w-9 flex-none" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-xs text-pc-fg">{names.pokemonName(m.pokemon)}</b>
                <span className="block truncate font-pc-mono text-[0.6875rem] text-pc-fg-subtle">
                  {t("dock.level", { level: m.pokemon.level })} ·{" "}
                  {m.loc.kind === "party" ? t("teams.fromParty") : t("teams.fromBox", { box: (m.loc.box ?? 0) + 1 })}
                </span>
              </span>
            </button>
          ))}
          {shown.length === 0 && <p className="col-span-2 p-3 text-center text-xs text-pc-fg-subtle">{t("teams.pickEmpty")}</p>}
        </div>
      </div>
    </Modal>
  )
}
