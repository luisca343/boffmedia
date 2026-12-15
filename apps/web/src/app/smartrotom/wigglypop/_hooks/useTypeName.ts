"use client"

import { useCallback } from "react"
import { useTranslations } from "next-intl"

/**
 * A Pokémon type key («dragon») in the viewer's language («Dragón»). The names are the
 * Pokédex's own `type_*` keys (`pokedex/common.json`, a CORE namespace, so they load on
 * every Wigglypop route): one source for every app, nothing duplicated here. A key the
 * Pokédex does not know falls back to the key, capitalised.
 */
export function useTypeName(): (type: string) => string {
  const t = useTranslations("pokedex")
  return useCallback(
    (type: string) => {
      const key = `type_${type.toLowerCase()}`
      return t.has(key) ? t(key) : type.charAt(0).toUpperCase() + type.slice(1)
    },
    [t],
  )
}
