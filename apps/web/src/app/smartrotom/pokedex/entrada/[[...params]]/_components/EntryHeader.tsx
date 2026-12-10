"use client"

import { useEffect } from "react"
import { useTranslations } from "next-intl"
import type { Pokemon } from "@/types/Pokemon"
import { DexChromeStyles } from "../../../_components/DexChromeStyles"
import { accentStyle, resolveAccent } from "../../../_utils/typeAccent"
import { useTypeAccent } from "../../../_hooks/useTypeAccent"
import { recordRecentlyViewed } from "../../../_hooks/useRecentlyViewed"
import { EntryTabs } from "./EntryTabs"
import { EntryShowcase } from "./EntryShowcase"
import { EntryList } from "./PokemonList"
import { usePkCompact } from "./VariantTray"

/**
 * The entry frame: the Pokémon list (264 px column, or a 76 px rail when compact) | the showcase
 * (about 470 px, or 286 px) | the pane of numbered sections under its quick-access nav. The
 * current Pokémon's types set `--pk-accent` on the root, so tabs and sections re-tint together.
 * The showcase never scrolls; only the pane does.
 */
export function EntryHeader({
  pokemon,
  formIndex,
  formName,
  children,
}: {
  pokemon: Pokemon
  formIndex: number
  formName: string
  children?: React.ReactNode
}) {
  const t = useTranslations("pokedex")
  const compact = usePkCompact()
  // Follow the selected form (its types and sprite), falling back to the first form's.
  const form = pokemon.forms[formIndex] ?? pokemon.forms[0]
  const types = ((form?.types ?? pokemon.forms[0]?.types) as (string | null | undefined)[] | undefined)?.filter((type): type is string => Boolean(type))
  const accent = useTypeAccent(resolveAccent(types))

  const spriteUrl = form?.spriteUrl
  useEffect(() => {
    recordRecentlyViewed({ dex: pokemon.dex, form: formName, name: pokemon.name, spriteUrl })
  }, [pokemon.dex, formName, pokemon.name, spriteUrl])

  return (
    <div
      className="dex-scope dex-accent-root grid h-full min-h-0 grid-cols-[264px_minmax(0,470px)_minmax(0,1fr)] bg-pk-gr-0 pk-compact:grid-cols-[76px_286px_minmax(0,1fr)]"
      style={accentStyle(accent)}
    >
      <DexChromeStyles />
      <EntryList current={{ dex: pokemon.dex, form: formName }} compact={compact} />
      <section aria-label={t("showcase.label")} className="min-h-0 min-w-0 overflow-hidden border-r border-pk-ln-1">
        <EntryShowcase pokemon={pokemon} formIndex={formIndex} formName={formName} />
      </section>
      <div className="flex min-h-0 min-w-0 flex-col">
        <EntryTabs resetKey={`${pokemon.dex}:${formName}`} />
        {children && <div className="min-h-0 flex-1 overflow-auto">{children}</div>}
      </div>
    </div>
  )
}
