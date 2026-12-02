"use client"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { SmartRotomButton } from "@/components/smartrotom/ui"
import { useTranslations } from "next-intl"
import { paletteLabel } from "../../../dexUtils"
import { useEntryVariant, type GenderPalettes, type PaletteInfo } from "./EntryVariantContext"

interface PalettesSectionProps {
  pokemonIndex: number
  formName: string
}

/** A palette is identified by name AND sprite: the API can list one name twice with different sprites. */
const sameTile = (a: PaletteInfo, b: PaletteInfo) => a.name === b.name && (a.sprite ?? "") === (b.sprite ?? "")

export function PalettesSection({ pokemonIndex, formName }: PalettesSectionProps) {
  const t = useTranslations("pokedex")
  const { palettes, gender, palette: selected, sprite: selectedSprite, select } = useEntryVariant()

  if (palettes.length === 0 || palettes.every((p) => p.palettes.length === 0)) return null

  const current = palettes.find((entry) => entry.gender === gender) ?? palettes[0]
  // Dedupe exact repeats within a gender only: the same palette under another gender is a different variant.
  const unique = current.palettes.filter((palette, index, self) => index === self.findIndex((p) => sameTile(p, palette)))
  const selectedTile: PaletteInfo = { name: selected, sprite: selectedSprite }

  const genderLabel = (value: string) =>
    value === "MALE" ? t("hero.genderMale") : value === "FEMALE" ? t("hero.genderFemale") : value.charAt(0) + value.slice(1).toLowerCase()

  // Keep the palette across genders when the new gender has it, taking that gender's own sprite.
  const pickGender = (next: GenderPalettes) => {
    const match = next.palettes.find((palette) => palette.name === selected)
      ?? next.palettes.find((palette) => palette.name === "none") ?? next.palettes[0]
    select({ gender: next.gender, palette: match?.name ?? "none", sprite: match?.sprite })
  }

  return (
    <div className="flex flex-col gap-3">
      {palettes.length > 1 && (
        <div role="radiogroup" aria-label={t("hero.genderLabel")} className="flex gap-1.5">
          {palettes.map((entry) => {
            const active = entry.gender === current.gender
            return (
              <SmartRotomButton
                key={entry.gender}
                type="button"
                role="radio"
                aria-checked={active}
                size="sm"
                variant={active ? "noShadow" : "ghost"}
                onClick={() => pickGender(entry)}
              >
                {genderLabel(entry.gender)}
              </SmartRotomButton>
            )
          })}
        </div>
      )}
      <div role="group" aria-label={t("hero.palettesChoose")} className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2.5">
        {unique.map((palette) => {
          const isShiny = palette.name === "shiny"
          const isSelected = sameTile(palette, selectedTile)
          return (
            <button
              type="button"
              key={`${palette.name}|${palette.sprite ?? ""}`}
              aria-pressed={isSelected}
              onClick={() => select({ palette: palette.name, sprite: palette.sprite })}
              className={`relative bg-white/[0.02] border rounded-xl p-[14px_8px] flex flex-col items-center gap-2 cursor-pointer transition-all ${
                isSelected
                  ? "border-pk-primary-400 bg-pk-primary-400/[0.06]"
                  : isShiny
                    ? "border-pk-accent-300/30 hover:border-pk-accent-300/60 hover:bg-pk-accent-300/[0.05]"
                    : "border-white/[0.05] hover:border-pk-primary-400/30 hover:bg-pk-primary-400/[0.03]"
              }`}
            >
              <PokemonSprite
                width={64}
                height={64}
                id={pokemonIndex}
                form={formName}
                palette={palette.name}
                resource={palette.sprite}
                hide={true}
                showStatus={false}
                pixelated={true}
                className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.3)]"
              />
              <span className="text-xs text-pk-surface-200 font-medium">{paletteLabel(t, palette.name)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
