"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useMons } from "../_hooks/queries"
import { usePcNames } from "../_hooks/usePcNames"
import { useDexView, usePcSection, type DexTrack } from "../_hooks/usePcSection"
import { usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { genOf, isShiny } from "../_utils/derive"
import { TONE_TEXT } from "../_utils/tones"
import { Bar, ChipButton, Icon, Sprite, Switch } from "./ui"

export const DEX_GENS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const

/**
 * What the player holds for one track. The species list is the real Pokédex, not a
 * hardcoded count; if nothing else has pulled it yet, pull it here (`isLoading` guards
 * the double fetch). The shiny track counts only shiny copies.
 */
export function useDexProgress(track: DexTrack) {
  const { mons } = useMons()
  const allPokemon = usePokemonStore((s) => s.allPokemon)
  const isLoading = usePokemonStore((s) => s.isLoading)
  const fetchAllPokemon = usePokemonStore((s) => s.fetchAllPokemon)

  useEffect(() => {
    if (!allPokemon.length && !isLoading) void fetchAllPokemon()
  }, [allPokemon.length, isLoading, fetchAllPokemon])

  const species = useMemo(() => {
    const seen = new Set<number>()
    return allPokemon
      .filter((p) => !seen.has(p.dex) && !!seen.add(p.dex))
      .sort((a, b) => a.dex - b.dex)
  }, [allPokemon])

  const have = useMemo(() => {
    const m = new Map<number, number>()
    for (const { pokemon } of mons) {
      if (track === "shiny" && !isShiny(pokemon)) continue
      m.set(pokemon.dex, (m.get(pokemon.dex) ?? 0) + 1)
    }
    return m
  }, [mons, track])

  const perGen = useMemo(() => {
    const out = new Map<number, { have: number; total: number }>()
    for (const g of DEX_GENS) out.set(g, { have: 0, total: 0 })
    for (const s of species) {
      const e = out.get(genOf(s.dex))!
      e.total += 1
      if (have.has(s.dex)) e.have += 1
    }
    return out
  }, [species, have])

  const got = species.filter((s) => have.has(s.dex)).length
  let dupes = 0
  for (const n of have.values()) dupes += n - 1

  return { species, have, perGen, got, total: species.length, dupes, loading: !species.length }
}

const trackBar = (track: DexTrack) =>
  track === "shiny"
    ? "linear-gradient(90deg, rgb(var(--pc-amber)), rgb(var(--pc-gold)))"
    : "linear-gradient(90deg, rgb(var(--pc-accent)), rgb(var(--pc-cyan)))"

/**
 * A read-only tracker. There is deliberately no "auto-organizar" button: with only a
 * single-swap `/pc/move`, gathering one of every species would be hundreds of sequential
 * round-trips against the game server. Showing the gaps is honest; moving 900 Pokémon
 * behind one click is not.
 */
export function LivingDex() {
  const t = useTranslations("pc")
  const names = usePcNames()
  const { mons } = useMons()
  const { go } = usePcSection()
  const { gen, track, setTrack, setGen } = useDexView()
  const { species, have, got, total, dupes, loading } = useDexProgress(track)
  const search = usePcUi((s) => s.search)
  const setActiveBox = usePcUi((s) => s.setActiveBox)
  const setDetail = usePcUi((s) => s.setDetail)
  const [onlyMissing, setOnlyMissing] = useState(false)

  const q = search.trim().toLowerCase().replace("#", "")
  const qNum = /^\d+$/.test(q) ? Number(q) : null
  // Nicknames of what the player holds, so "Rayo" finds the Pikachu they renamed.
  const nicknames = useMemo(() => {
    const m = new Map<number, string[]>()
    for (const { pokemon: p } of mons) {
      if (!p.name) continue
      const list = m.get(p.dex) ?? []
      list.push(p.name.toLowerCase())
      m.set(p.dex, list)
    }
    return m
  }, [mons])
  const shown = species.filter(
    (d) =>
      genOf(d.dex) === gen &&
      (!onlyMissing || !have.has(d.dex)) &&
      (!q ||
        (qNum !== null && qNum === d.dex) ||
        d.name.toLowerCase().includes(q) ||
        names.speciesName(d.name).toLowerCase().includes(q) ||
        (nicknames.get(d.dex) ?? []).some((n) => n.includes(q))),
  )
  const pct = total ? Math.round((got / total) * 100) : 0

  const goTo = (dexNum: number) => {
    const match = (m: Mon) => m.pokemon.dex === dexNum && (track === "normal" || isShiny(m.pokemon))
    const found = mons.find((m) => match(m) && m.loc.kind === "box") ?? mons.find(match)
    if (!found) return
    if (found.loc.kind === "box") setActiveBox(found.loc.box ?? 0)
    setDetail(found.loc)
    go("cajas")
  }

  return (
    <section aria-label={t("livingDex.title")} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b border-pc-line bg-[var(--pc-panel)] px-4 py-3 backdrop-blur-md">
        <h1 className="font-pc-display text-[1.0625rem] font-bold text-pc-fg">{t("livingDex.title")}</h1>
        <div role="group" aria-label={t("livingDex.track")} className="flex gap-[0.3125rem]">
          {(["normal", "shiny"] as const).map((k) => (
            <ChipButton key={k} active={track === k} aria-pressed={track === k} onClick={() => setTrack(k)}>
              {k === "shiny" && <Icon name="sparkles" size={12} />}
              {t(`livingDex.${k}`)}
            </ChipButton>
          ))}
        </div>
        <div className="min-w-[10rem] flex-1">
          <div className="mb-1 flex items-baseline justify-between gap-2 text-[0.75rem] text-pc-fg-muted">
            <span>
              <b className={`font-pc-mono text-[0.9375rem] font-extrabold ${TONE_TEXT.warn}`}>{got}</b>
              {t("livingDex.of", { total, pct })}
            </span>
            <span>{t("livingDex.missing", { count: total - got })}</span>
          </div>
          <Bar pct={pct} tone={trackBar(track)} />
        </div>
        <span className="rounded-pc-pill border border-pc-line px-2.5 py-0.5 text-[0.75rem] text-pc-fg-muted pcq-699:hidden">
          {t(track === "shiny" ? "livingDex.dupesShiny" : "livingDex.dupes", { count: dupes })}
        </span>
        <label className="flex items-center gap-2 text-[0.8125rem] text-pc-fg-muted">
          <Switch checked={onlyMissing} onChange={setOnlyMissing} label={t("livingDex.onlyMissing")} />
          {t("livingDex.onlyMissing")}
        </label>
        {/* Phone: the generations sit here; the sidebar strip has no room for them. */}
        <div role="group" aria-label={t("livingDex.generations")} className="hidden w-full gap-1.5 overflow-x-auto pcq-699:flex">
          {DEX_GENS.map((g) => (
            <ChipButton key={g} active={g === gen} aria-pressed={g === gen} onClick={() => setGen(g)} className="flex-none">
              {t("livingDex.gen", { gen: g })}
            </ChipButton>
          ))}
        </div>
      </header>

      {shown.length > 0 ? (
        <ul
          aria-label={t("livingDex.genAria", { gen })}
          className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2 p-4 pcq-699:grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] pcq-699:gap-1.5 pcq-699:p-2.5"
        >
          {shown.map((d) => {
            const n = have.get(d.dex)
            const name = names.speciesName(d.name)
            const num = `#${String(d.dex).padStart(4, "0")}`
            return n ? (
              <li key={d.dex} className="aspect-square min-w-0">
              <button
                type="button"
                onClick={() => goTo(d.dex)}
                aria-label={t("livingDex.goTo", { name })}
                title={t("livingDex.goTo", { name })}
                className="relative flex h-full w-full min-w-0 flex-col items-center justify-center rounded-[10px] border border-pc-line-strong bg-gradient-to-b from-[rgb(13_20_36_/_.5)] to-[rgb(9_14_26_/_.65)] p-1 hover:border-pc-accent"
              >
                <Sprite dex={d.dex} palette={track === "shiny" ? "shiny" : undefined} className="h-[58%] w-[58%]" alt="" />
                <span className="font-pc-mono text-[0.6875rem] leading-none text-pc-fg-subtle">{num}</span>
                <span className="w-full truncate text-center text-[0.6875rem] leading-tight text-pc-fg-muted">{name}</span>
                {n > 1 && (
                  <span className={`absolute right-[3px] top-[3px] font-pc-mono text-[0.6875rem] font-extrabold leading-none ${TONE_TEXT.info}`}>
                    ×{n}
                  </span>
                )}
              </button>
              </li>
            ) : (
              <li key={d.dex} className="aspect-square min-w-0">
                <div title={name} className="flex h-full w-full min-w-0 flex-col items-center justify-center rounded-[10px] border border-dashed border-pc-line bg-white/[.015] p-1">
                  <span className="sr-only">{t("livingDex.notCaught", { name })}</span>
                  <span aria-hidden className="font-pc-mono text-[0.6875rem] leading-none text-pc-fg-muted">{num}</span>
                  <span aria-hidden className="w-full truncate text-center text-[0.6875rem] leading-tight text-pc-fg-muted">{name}</span>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="p-8 text-center text-pc-fg-subtle">
          {loading ? t("livingDex.loading") : q ? t("livingDex.noMatch") : t("livingDex.noGaps")}
        </p>
      )}
    </section>
  )
}

/** The sidebar's generation list: a column, an icon-width column at pcq-999, a strip at pcq-699. */
export function DexGenList() {
  const t = useTranslations("pc")
  const { gen, track, setGen } = useDexView()
  const { perGen } = useDexProgress(track)
  return (
    <ul
      aria-label={t("livingDex.generations")}
      className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2 pt-1 pcq-999:items-center pcq-699:flex-row pcq-699:overflow-x-auto pcq-699:overflow-y-hidden pcq-699:p-1.5"
    >
      {DEX_GENS.map((g) => {
        const e = perGen.get(g) ?? { have: 0, total: 0 }
        const on = g === gen
        const full = e.total > 0 && e.have === e.total
        return (
          <li key={g} className="flex-none pcq-699:h-full">
          <button
            type="button"
            aria-current={on ? "true" : undefined}
            aria-label={t("livingDex.genLabel", { gen: g, have: e.have, total: e.total })}
            title={t("livingDex.genLabel", { gen: g, have: e.have, total: e.total })}
            onClick={() => setGen(g)}
            className={`flex w-full items-center gap-2.5 rounded-[11px] border px-2.5 py-1.5 text-left pcq-999:w-[3.25rem] pcq-999:justify-center pcq-999:px-0 pcq-699:h-full ${
              on ? "border-pc-line-strong bg-pc-accent/[.13]" : "border-transparent hover:bg-white/[.04]"
            }`}
          >
            <span className="font-pc-mono text-[0.75rem] font-extrabold text-pc-accent">{g}</span>
            <span className="min-w-0 flex-1 pcq-999:hidden">
              <span className="flex items-baseline justify-between gap-2 text-[0.78125rem]">
                <b className={on ? "text-pc-fg" : "text-pc-fg-muted"}>{t("livingDex.gen", { gen: g })}</b>
                <span className="font-pc-mono text-[0.6875rem] text-pc-fg-subtle">
                  {e.have}/{e.total}
                </span>
              </span>
              <Bar
                pct={e.total ? (e.have / e.total) * 100 : 0}
                tone={full ? "rgb(var(--pc-green))" : trackBar(track)}
                height={4}
                className="mt-1"
              />
            </span>
          </button>
          </li>
        )
      })}
    </ul>
  )
}
