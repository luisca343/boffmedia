"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { Pokemon } from "@/types/Pokemon"
import { Segmented } from "../../../_components/ui"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { getForm, paletteLabel } from "../../../dexUtils"
import { useEntryVariant, type GenderPalettes, type PaletteInfo } from "./EntryVariantContext"

// One control vocabulary for everything that changes what the viewer shows: form, gender and
// palette are all rows of the same segmented control, labelled the same way, selected in the
// entry's type accent. Form options are links (a form is its own URL); gender and palette are
// local state shared with the viewer and the variants gallery through EntryVariantContext.

/** A palette is identified by name AND sprite: the API can list one name twice with different sprites. */
export const sameTile = (a: PaletteInfo, b: PaletteInfo) => a.name === b.name && (a.sprite ?? "") === (b.sprite ?? "")

export function uniquePalettes(entry: GenderPalettes | undefined): PaletteInfo[] {
  if (!entry) return []
  // Dedupe exact repeats within a gender only: the same palette under another gender is a different variant.
  return entry.palettes.filter((palette, index, self) => index === self.findIndex((p) => sameTile(p, palette)))
}

function Row({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-white/[0.06] py-2.5 first:border-t-0">
      <span id={id} className="font-pk-mono text-[0.6875rem] uppercase tracking-[0.1em] text-pk-surface-500">
        {label}
      </span>
      {children}
    </div>
  )
}

export function AppearanceControls({ pokemon, formIndex, formName }: { pokemon: Pokemon; formIndex: number; formName: string }) {
  const t = useTranslations("pokedex")
  const { palettes, gender, palette: selected, sprite: selectedSprite, select } = useEntryVariant()
  const idBase = `appearance-${pokemon.dex}`

  const current = palettes.find((entry) => entry.gender === gender) ?? palettes[0]
  const tiles = uniquePalettes(current)
  const selectedTile: PaletteInfo = { name: selected, sprite: selectedSprite }

  const genderLabel = (value: string) =>
    value === "MALE" ? t("hero.genderMale") : value === "FEMALE" ? t("hero.genderFemale") : value.charAt(0) + value.slice(1).toLowerCase()

  // Keep the palette across genders when the new gender has it, taking that gender's own sprite.
  const pickGender = (next: GenderPalettes) => {
    const match = next.palettes.find((p) => p.name === selected) ?? next.palettes.find((p) => p.name === "none") ?? next.palettes[0]
    select({ gender: next.gender, palette: match?.name ?? "none", sprite: match?.sprite })
  }

  const showForms = pokemon.forms.length > 1
  const showGender = palettes.length > 1
  const showPalettes = tiles.length > 1
  if (!showForms && !showGender && !showPalettes) return null

  return (
    <div>
      {showForms && (
        <Row label={t("hero.forms")} id={`${idBase}-form`}>
          <Segmented
            variant="plain"
            labelledBy={`${idBase}-form`}
            value={String(formIndex)}
            options={pokemon.forms.map((form, idx) => ({
              value: String(idx),
              href: `/smartrotom/pokedex/entrada/${pokemon.dex}/${idx + 1}`,
              label: getForm(form.name || "base", t) || t("hero.baseForm"),
            }))}
          />
        </Row>
      )}

      {showGender && (
        <Row label={t("hero.genderLabel")} id={`${idBase}-gender`}>
          <Segmented
            variant="plain"
            mode="radio"
            labelledBy={`${idBase}-gender`}
            value={current?.gender ?? null}
            onChange={(value) => {
              const entry = palettes.find((p) => p.gender === value)
              if (entry) pickGender(entry)
            }}
            options={palettes.map((entry) => ({ value: entry.gender, label: genderLabel(entry.gender) }))}
          />
        </Row>
      )}

      {showPalettes && (
        <Row label={t("hero.palette")} id={`${idBase}-palette`}>
          <Segmented
            variant="plain"
            mode="radio"
            labelledBy={`${idBase}-palette`}
            value={`${selectedTile.name}|${selectedTile.sprite ?? ""}`}
            onChange={(value) => {
              const tile = tiles.find((x) => `${x.name}|${x.sprite ?? ""}` === value)
              if (tile) select({ palette: tile.name, sprite: tile.sprite })
            }}
            options={tiles.map((tile) => ({
              value: `${tile.name}|${tile.sprite ?? ""}`,
              className: "pl-1",
              label: (
                <>
                  <PokemonSprite
                    width={24}
                    height={24}
                    id={pokemon.dex}
                    form={formName}
                    palette={tile.name}
                    resource={tile.sprite}
                    hide={true}
                    showStatus={false}
                    pixelated={true}
                  />
                  {paletteLabel(t, tile.name)}
                </>
              ),
            }))}
          />
        </Row>
      )}
    </div>
  )
}
