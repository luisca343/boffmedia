"use client"

import { useQuery } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import type { Registry } from "@/types/pokedex"

export interface VitrinaEntry {
  dex: number
  form: string
  palette: string
  shiny: boolean
  caughtAt: string | null
  name?: string
}

/**
 * A trainer's collection, read straight from the Pokédex registry — the same rows the
 * Pokédex app shows. Rooker stores nothing about captures; the Vitrina is a *view* of
 * data that already exists, which is why it is correct on day one for every player who
 * has ever caught anything.
 *
 * `limit` is the newest-first cap the API applies (its default is 20, its maximum 500).
 * The profile shelf passes 8. The registry also holds sightings, which are dropped here,
 * so the request reads a wider window (VITRINA_WINDOW) and the result is cut to `limit`
 * captures afterwards: otherwise a trainer whose newest rows are sightings gets an empty shelf.
 *
 * "Shiny" is not a column: a registry row is shiny when its palette is anything other
 * than `none`. That derivation lives here, once, rather than at each of the four places
 * that care.
 */
/** Rows read per request when a `limit` is given: room for sightings between captures. */
const VITRINA_WINDOW = 200

export function useVitrina(uuid: string | null | undefined, limit?: number) {
  const t = useTranslations("rooker")
  return useQuery({
    queryKey: ["rooker", "vitrina", uuid, limit],
    queryFn: async () => {
      const res = await PokemonService.getPokedexRegistries(
        uuid!,
        limit ? { limit: Math.max(limit, VITRINA_WINDOW) } : undefined,
      )
      if (!res.success || !res.data) {
        throw new Error(res.userMessage ?? t("vitrina.loadError"))
      }
      const entries: VitrinaEntry[] = (res.data as Registry[])
        .filter((r) => Boolean(r.caughtAt))
        .map((r) => ({
          dex: r.pokemonId,
          form: r.formId || "base",
          palette: r.paletteId || "none",
          shiny: Boolean(r.paletteId) && r.paletteId !== "none",
          caughtAt: r.caughtAt ?? null,
        }))
      // Newest capture first: the Vitrina is a trophy case, and the newest trophy is
      // the one worth showing.
      entries.sort((a, b) => (b.caughtAt ?? "").localeCompare(a.caughtAt ?? ""))
      return entries
    },
    enabled: Boolean(uuid),
    staleTime: 60_000,
  })
}
