"use client"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { useTranslations } from "next-intl"
import { paletteLabel } from "../../../dexUtils"
import { useEntryVariant, type PaletteInfo } from "./EntryVariantContext"
import { sameTile, uniquePalettes } from "./AppearanceControls"
import { STATUS_META } from "../../../_utils/dexMeta"

interface PalettesSectionProps {
  pokemonIndex: number
  formName: string
}

/**
 * The variants gallery: every palette of the selected gender at a size you can compare. It is
 * the same selection as the viewer's palette row (EntryVariantContext), so picking a tile here
 * changes the viewer, and the gender chosen in the viewer decides which tiles show.
 */
export function PalettesSection({ pokemonIndex, formName }: PalettesSectionProps) {
  const t = useTranslations("pokedex")
  const { palettes, gender, palette: selected, sprite: selectedSprite, select } = useEntryVariant()

  if (palettes.length === 0 || palettes.every((p) => p.palettes.length === 0)) return null

  const current = palettes.find((entry) => entry.gender === gender) ?? palettes[0]
  const tiles = uniquePalettes(current)
  const selectedTile: PaletteInfo = { name: selected, sprite: selectedSprite }

  return (
    <div
      role="radiogroup"
      aria-label={t("hero.palettesChoose")}
      className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2"
    >
      {tiles.map((tile) => {
        const isSelected = sameTile(tile, selectedTile)
        const isShiny = tile.name === "shiny"
        return (
          <button
            type="button"
            role="radio"
            key={`${tile.name}|${tile.sprite ?? ""}`}
            aria-checked={isSelected}
            onClick={() => select({ palette: tile.name, sprite: tile.sprite })}
            className={`flex flex-col items-center gap-1.5 rounded-lg px-2 pb-2.5 pt-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pk-accent-ui,#fb923c)] ${
              isSelected
                ? "bg-[color-mix(in_oklab,var(--pk-accent-ui,#fb923c)_14%,transparent)] shadow-[inset_0_0_0_1px_var(--pk-accent-ui,#fb923c)]"
                : "bg-white/[0.02] hover:bg-white/[0.05]"
            }`}
          >
            <PokemonSprite
              width={64}
              height={64}
              id={pokemonIndex}
              form={formName}
              palette={tile.name}
              resource={tile.sprite}
              hide={true}
              showStatus={false}
              pixelated={true}
              className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.3)]"
            />
            <span className="text-xs font-medium text-pk-surface-200" style={isShiny ? { color: STATUS_META.shiny.fg } : undefined}>
              {isShiny && <span aria-hidden="true">✦ </span>}
              {paletteLabel(t, tile.name)}
            </span>
          </button>
        )
      })}
    </div>
  )
}
