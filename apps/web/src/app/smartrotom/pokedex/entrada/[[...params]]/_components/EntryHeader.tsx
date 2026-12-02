"use client"

import { useEffect, useState } from "react"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { getPokemonNameAndForm, PILL_STATUS, PokedexStatus } from "../../../dexUtils"
import { usePokedexData } from "@/hooks/usePokedexData"
import type { Pokemon } from "@/types/Pokemon"
import { useTranslations } from "next-intl"
import { StatusPill, TypeChip, TypeGlyph } from "../../../_components/ui"
import { HubSidebar } from "../../../_components/HubSidebar"
import { DexChromeStyles } from "../../../_components/DexChromeStyles"
import { accentStyle, resolveAccent } from "../../../_utils/typeAccent"
import { useTypeAccent } from "../../../_hooks/useTypeAccent"
import { useCompactOnScroll } from "../../../_hooks/useCompactOnScroll"
import { recordRecentlyViewed } from "../../../_hooks/useRecentlyViewed"
import { EntryTabs } from "./EntryTabs"
import { EntryPager, type PagerTarget } from "./EntryPager"
import { EntryActions } from "./EntryActions"

/**
 * Entry chrome: type-reactive hero header that compacts into a slim bar as the
 * content pane scrolls, section tabs, share/favourite, and the prev/next pager.
 *
 * The current Pokémon's types set `--pk-accent` / `--pk-accent-2` on the root, so
 * the sidebar, tabs and header all re-tint together and cross-fade between entries.
 */
export function EntryHeader({
  pokemon,
  formName,
  prev,
  next,
  children,
}: {
  pokemon: Pokemon
  formName: string
  // Null when the nextprev lookup failed — the entry still renders, just without the pager.
  prev: PagerTarget
  next: PagerTarget
  children?: React.ReactNode
}) {
  const t = useTranslations("pokedex")
  // Follow the selected form (its types and sprite), falling back to the first form's.
  const form = pokemon.forms.find((f) => (f.name || "base") === formName) ?? pokemon.forms[0]
  // Single-type species can carry an empty second slot; drop it so it never renders as "normal".
  const types = ((form?.types ?? pokemon.forms[0]?.types) as (string | null | undefined)[] | undefined)?.filter(
    (type): type is string => Boolean(type),
  )
  // Subscribed, not read once: the dex usually lands after this renders.
  const { getPokemonStatus } = usePokedexData()
  const status = getPokemonStatus(pokemon.dex, formName)
  const isVisible = status !== PokedexStatus.UNSEEN
  const displayName = isVisible ? getPokemonNameAndForm(pokemon.name, formName, t).trim() : "???"
  const dexLabel = String(pokemon.dex).padStart(4, "0")

  const accent = useTypeAccent(resolveAccent(types))
  // The scroll container is the content pane below the header, not the window.
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null)
  const compact = useCompactOnScroll(scrollEl)

  const spriteUrl = form?.spriteUrl
  useEffect(() => {
    recordRecentlyViewed({ dex: pokemon.dex, form: formName, name: pokemon.name, spriteUrl })
  }, [pokemon.dex, formName, pokemon.name, spriteUrl])

  return (
    <div className="dex-scope dex-accent-root flex h-full" style={accentStyle(accent)}>
      <DexChromeStyles />
      <HubSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="dex-header" data-compact={compact}>
          <div className="dex-header-fx" aria-hidden="true" />

          <div className="dex-header-row">
            <div className="dex-portrait">
              {/* Faint radar rings: the home radar's signature, echoed behind the portrait. */}
              <div className="dex-portrait-rings" aria-hidden="true" />
              <div className="dex-portrait-card" />
              <div className="dex-portrait-shadow" aria-hidden="true" />
              <div className="dex-portrait-sprite">
                <div className="dex-bob">
                  <PokemonSprite
                    id={pokemon.dex}
                    form={formName}
                    palette="none"
                    width={112}
                    height={112}
                    hide={true}
                    inverted={true}
                    url={spriteUrl}
                    className="drop-shadow-[0_8px_10px_rgba(0,0,0,0.45)]"
                  />
                </div>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="dex-meta font-pk-mono text-pk-surface-400">{t("hero.dexNumber", { dex: dexLabel })}</div>
              <div className="flex min-w-0 items-center gap-3">
                <h1 className="dex-name m-0 mt-0.5 truncate font-pk-display font-bold tracking-tight text-pk-surface-50">
                  {displayName}
                </h1>
                <span className="dex-compact-only flex shrink-0 items-center gap-1 text-pk-surface-200" aria-hidden="true">
                  {types?.map((type) => (
                    <TypeGlyph key={type} type={type} size={14} />
                  ))}
                </span>
              </div>
              <div className="dex-chips flex flex-wrap items-center gap-2">
                {types?.map((type) => (
                  <TypeChip key={type} type={type} size="md" />
                ))}
                <StatusPill status={PILL_STATUS[status]} size="md" showDot={false} />
              </div>
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <EntryActions dex={pokemon.dex} form={formName} shareName={isVisible ? displayName : `#${dexLabel}`} />
              <EntryPager prev={prev} next={next} />
            </div>
          </div>

          <EntryTabs resetKey={`${pokemon.dex}:${formName}`} />
        </header>

        {children && (
          <div ref={setScrollEl} className="flex-1 overflow-auto">
            {children}
          </div>
        )}
      </div>
    </div>
  )
}
