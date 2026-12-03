import type { useTranslations } from "next-intl"

export const TERAS_GENERATION = 1000

type PokedexTranslations = ReturnType<typeof useTranslations<"pokedex">>

export function regionName(t: PokedexTranslations, gen: number): string | null {
  const key = `home.collection.regions.r${gen}`
  return t.has(key) ? t(key) : null
}

export function generationLabel(t: PokedexTranslations, gen: number): string {
  if (gen === TERAS_GENERATION) return t("home.collection.regions.r1000")
  return t("home.collection.genLabel", { gen })
}
