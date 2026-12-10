"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useLiveReading } from "../../_hooks/LiveReading"
import { useDexBreakdown } from "../../_hooks/useDexBreakdown"
import { useDexCounts } from "../../_hooks/useDexCounts"
import { favoriteKey, useFavorites } from "../../_hooks/useFavorites"
import { recentHref, useRecentlyViewed } from "../../_hooks/useRecentlyViewed"
import { entryLabel } from "../../_utils/entryNames"
import { generationLabel, regionName } from "../../_utils/generation"
import { milestone } from "../../_utils/inicio"
import { PokemonSprite } from "../PokemonSprite"
import { usePlayerState } from "./InicioBoard"

const BASE = "/smartrotom/pokedex"

function RetryLink({ onClick }: { onClick: () => void }) {
  const t = useTranslations("pokedex")
  return (
    <button type="button" onClick={onClick} className="pk-link inline-flex h-8 items-center rounded-[7px] border border-pk-ln-3 px-3 text-[13px] font-semibold">
      {t("inicio.retry")}
    </button>
  )
}

/** Where the player stands: species caught, the next milestone, one meter per region, and who they follow. */
function YouColumn() {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const nf = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const player = usePlayerState()
  const { refetch, getPokemonStatus } = usePokedexData()
  const { breakdown } = useDexBreakdown()
  const reading = useLiveReading()
  const favorites = useFavorites()
  const pokemonByDex = usePokemonStore((state) => state.pokemonByDex)

  const live = reading.feed.state === "ready" && !reading.feed.sample && !reading.lost
  const nearKeys = useMemo(
    () => new Set(reading.feed.state === "ready" && !reading.feed.sample ? reading.feed.spawns.map((s) => favoriteKey(s.dex, s.form)) : []),
    [reading.feed],
  )

  const species = breakdown?.species
  const next = species ? milestone(species.caught, species.total) : null

  let body
  if (player === "signedOut") {
    body = <p className="m-0 text-[14px] text-pk-tx-2">{t("you.signedOut")}</p>
  } else if (player === "error") {
    body = (
      <div className="flex flex-col items-start gap-2">
        <p className="m-0 text-[14px] text-pk-tx-2">{t("you.unavailable")}</p>
        <RetryLink onClick={() => void refetch()} />
      </div>
    )
  } else {
    body = (
      <>
        <p className="m-0 flex min-h-[40px] items-baseline gap-2">
          <b className="font-pc-display text-[34px] font-bold leading-none tabular-nums text-pk-tx-1">
            {species ? t("you.count", { caught: nf.format(species.caught), total: nf.format(species.total) }) : <span aria-hidden="true" className="pk-sk inline-block h-8 w-40 align-middle" />}
          </b>
          {species && <span className="text-[13px] text-pk-tx-2">{t("you.countLabel")}</span>}
        </p>
        <p className="m-0 min-h-[20px] text-[14px] text-pk-tx-2">
          {next === "complete" ? t("you.complete") : next ? t("you.milestone", { left: nf.format(next.left), goal: nf.format(next.goal) }) : ""}
        </p>
        <h3 className="m-0 mt-1 text-[13px] font-semibold text-pk-tx-3">{t("you.regionsLabel")}</h3>
        <ul className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-1 p-0 pk-compact:grid-cols-1">
          {(breakdown?.gens ?? []).map((g) => {
            const region = regionName(t, g.gen) ?? generationLabel(t, g.gen)
            const pct = g.total > 0 ? Math.min(100, (g.caught / g.total) * 100) : 0
            return (
              <li key={g.gen}>
                <Link
                  href={`${BASE}/mi-pokedex?pagina=g${g.gen}`}
                  aria-label={t("you.regionAria", { region, caught: g.caught, total: g.total })}
                  className="grid min-h-8 grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[5px] text-[13px] text-pk-tx-1 hover:bg-pk-gr-1"
                >
                  <span className="truncate">{region}</span>
                  <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-[2px] bg-pk-gr-3">
                    <i className="block h-full bg-pk-tx-2" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="font-pk-mono text-[12px] tabular-nums text-pk-tx-2">
                    {g.caught} / {g.total}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </>
    )
  }

  const followed = favorites.slice(0, 5)
  return (
    <section aria-labelledby="ini-you" className="flex min-w-0 flex-col gap-2 py-4 pl-5 pr-[22px] pk-compact:px-3">
      <h2 id="ini-you" tabIndex={-1} className="m-0 font-pc-display text-[20px] font-bold text-pk-tx-1">
        {t("you.title")}
      </h2>
      {body}
      <h3 className="m-0 mt-3 flex items-baseline gap-2 text-[13px] font-semibold text-pk-tx-3">
        {t("you.followTitle")}
        <span className="font-pk-mono text-[12px] font-medium tabular-nums">{favorites.length}</span>
      </h3>
      {followed.length === 0 ? (
        <p className="m-0 text-[14px] text-pk-tx-2">{t("you.followEmpty")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {followed.map((key) => {
            const [dexRaw, ...rest] = key.split(":")
            const dex = Number(dexRaw)
            const form = rest.join(":") || "base"
            const pokemon = pokemonByDex[dex]
            const unseen = player === "ready" && getPokemonStatus(dex, form) === 0
            const no = String(dex).padStart(4, "0")
            const label = unseen || !pokemon ? (unseen ? "???" : t("hero.dexNumber", { dex: no })) : entryLabel(t, pokemon.name, form)
            const near = nearKeys.has(favoriteKey(dex, form))
            return (
              <li key={key} className="border-b border-pk-ln-1 last:border-b-0">
                <Link href={`${BASE}/entrada/${dex}/${form}`} className="flex min-h-10 items-center gap-3 text-[14px] text-pk-tx-1 hover:bg-pk-gr-1">
                  <span aria-hidden="true" className={`grid h-8 w-8 flex-none place-items-center overflow-hidden ${unseen ? "[filter:invert(.3)]" : ""}`}>
                    <PokemonSprite id={dex} form={form} palette="none" width={32} height={32} forceBlack={unseen} />
                  </span>
                  <b className="min-w-0 flex-1 truncate font-semibold">{label}</b>
                  {live && <span className="flex-none text-[12.5px] text-pk-tx-2">{near ? t("you.near") : t("you.away")}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** The four places to look things up, and what the player opened last. */
function RefColumn() {
  const t = useTranslations("pokedex")
  const counts = useDexCounts()
  const recent = useRecentlyViewed()
  const player = usePlayerState()
  const { getPokemonStatus } = usePokedexData()

  const links: { href: string; label: string; line: string }[] = [
    { href: `${BASE}/tipos`, label: t("consulta.tab.tipos"), line: t("ref.tipos") },
    { href: `${BASE}/movimientos`, label: t("consulta.tab.movimientos"), line: counts.moves === undefined ? "" : t("ref.movimientos", { count: counts.moves }) },
    { href: `${BASE}/habilidades`, label: t("consulta.tab.habilidades"), line: counts.abilities === undefined ? "" : t("ref.habilidades", { count: counts.abilities }) },
    { href: `${BASE}/localizacion`, label: t("band.key.habitats"), line: counts.biomes === undefined ? "" : t("ref.habitats", { count: counts.biomes }) },
  ]

  return (
    <section aria-labelledby="ini-ref" className="flex min-w-0 flex-col gap-2 border-l border-pk-ln-1 py-4 pl-[22px] pr-5 pk-compact:border-l-0 pk-compact:border-t pk-compact:px-3">
      <h2 id="ini-ref" tabIndex={-1} className="m-0 font-pc-display text-[20px] font-bold text-pk-tx-1">
        {t("band.key.consulta")}
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {links.map((l) => (
          <li key={l.href} className="border-b border-pk-ln-1 last:border-b-0">
            <Link href={l.href} className="grid min-h-12 grid-cols-[8rem_minmax(0,1fr)_auto] items-center gap-x-4 py-1.5 hover:bg-pk-gr-1 pk-compact:grid-cols-[6.5rem_minmax(0,1fr)_auto]">
              <b className="pk-link text-[14px] font-semibold">{l.label}</b>
              <span className="min-h-[20px] text-[13px] leading-5 text-pk-tx-2">{l.line}</span>
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-pk-tx-3">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
      <h3 className="m-0 mt-3 text-[13px] font-semibold text-pk-tx-3">{t("ref.recent")}</h3>
      {recent.length === 0 ? (
        <p className="m-0 text-[14px] text-pk-tx-2">{t("ref.recentEmpty")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {recent.slice(0, 6).map((entry) => {
            const unseen = player === "ready" && getPokemonStatus(entry.dex, entry.form) === 0
            const no = String(entry.dex).padStart(4, "0")
            const label = unseen ? t("hero.dexNumber", { dex: no }) : `${t("hero.dexNumber", { dex: no })} ${entryLabel(t, entry.name, entry.form)}`
            return (
              <li key={`${entry.dex}:${entry.form}`}>
                <Link href={recentHref(entry)} aria-label={label} className={`grid h-12 w-12 place-items-center rounded-[6px] bg-pk-gr-1 hover:bg-pk-gr-2 ${unseen ? "[&_img]:[filter:brightness(0)_invert(.3)]" : ""}`}>
                  <PokemonSprite id={entry.dex} form={entry.form} palette="none" width={40} height={40} url={entry.spriteUrl} forceBlack={unseen} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Below the first screen: where the player stands, and the reference. Rules and type only, no cards. */
export function InicioBelow() {
  return (
    <div className="grid grid-cols-2 border-t border-pk-ln-1 pk-compact:grid-cols-1">
      <YouColumn />
      <RefColumn />
    </div>
  )
}
