"use client"

import Link from "next/link"
import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { usePokemonStore } from "@/stores/pokemonStore"
import { PokemonSprite } from "../../_components/PokemonSprite"
import { usePlayerState } from "../../_components/inicio/InicioBoard"
import { useLiveReading } from "../../_hooks/LiveReading"
import { favoriteKey, useFavorites } from "../../_hooks/useFavorites"
import { entryLabel } from "../../_utils/entryNames"

const BASE = "/smartrotom/pokedex"

/**
 * The Pokémon the player follows, each with its state and whether it can appear near them in the current
 * reading. Out of the game there is no reading, so no row claims either: one line says so.
 */
export function FollowingPage() {
  const t = useTranslations("pokedex")
  const favorites = useFavorites()
  const player = usePlayerState()
  const { getPokemonStatus } = usePokedexData()
  const reading = useLiveReading()
  const pokemonByDex = usePokemonStore((state) => state.pokemonByDex)

  const live = reading.feed.state === "ready" && !reading.feed.sample && !reading.lost
  const near = useMemo(
    () => new Set(reading.feed.state === "ready" && !reading.feed.sample ? reading.feed.spawns.map((s) => favoriteKey(s.dex, s.form)) : []),
    [reading.feed],
  )

  return (
    <section aria-labelledby="prog-follow" className="flex min-w-0 flex-col gap-3">
      <h2 id="prog-follow" className="m-0 flex items-baseline gap-3 font-pc-display text-[22px] font-bold text-pk-tx-1">
        {t("progreso.seguimiento")}
        <span className="font-pk-mono text-[14px] font-medium tabular-nums text-pk-tx-2">{favorites.length}</span>
      </h2>
      {favorites.length === 0 ? (
        <p className="m-0 text-[14px] text-pk-tx-2">{t("you.followEmpty")}</p>
      ) : (
        <>
          {!live && <p className="m-0 text-[13px] text-pk-tx-2">{t("progreso.followNoReading")}</p>}
          <ul className="m-0 flex list-none flex-col p-0">
            {favorites.map((key) => {
              const [dexRaw, ...rest] = key.split(":")
              const dex = Number(dexRaw)
              const form = rest.join(":") || "base"
              const pokemon = pokemonByDex[dex]
              const state = player === "ready" ? getPokemonStatus(dex, form) : null
              const unseen = state === 0
              const no = String(dex).padStart(4, "0")
              const label = unseen ? "???" : pokemon ? entryLabel(t, pokemon.name, form) : t("hero.dexNumber", { dex: no })
              const stateWord = state === null || unseen ? null : t(state === 1 ? "dexStatus.seen" : state === 2 ? "dexStatus.caught" : "dexStatus.shiny")
              return (
                <li key={key} className="border-b border-pk-ln-1 last:border-b-0">
                  <Link href={`${BASE}/entrada/${dex}/${form}`} className="flex min-h-12 items-center gap-3 text-[14px] text-pk-tx-1 hover:bg-pk-gr-1">
                    <span aria-hidden="true" className={`grid h-10 w-10 flex-none place-items-center overflow-hidden ${unseen ? "[filter:invert(.3)]" : ""}`}>
                      <PokemonSprite id={dex} form={form} palette="none" width={36} height={36} forceBlack={unseen} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <b className="truncate font-semibold">{label}</b>
                      <span className="font-pk-mono text-[12px] tabular-nums text-pk-tx-2">
                        {t("hero.dexNumber", { dex: no })}
                        {stateWord ? ` · ${stateWord}` : unseen ? ` · ${t("progreso.unseen")}` : ""}
                      </span>
                    </span>
                    {live && <span className="flex-none text-[13px] text-pk-tx-2">{near.has(favoriteKey(dex, form)) ? t("you.near") : t("you.away")}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
