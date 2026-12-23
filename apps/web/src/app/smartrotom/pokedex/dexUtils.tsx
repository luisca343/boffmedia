import type { PokedexData } from "@/types/pokedex"
import type { Palette, Pokemon } from "@/types/Pokemon"
import { usePokemonStore } from "@/stores/pokemonStore"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import type { Pokemon as PokemonType } from "@/types/Pokemon"
import type { DexStatus } from "./_utils/dexMeta"
import { TYPE_EFF } from "@boffmedia/pokemon-identity"

const SPRITES_BASE_URL = "/smartrotom/packs"
const IMAGES_BASE_URL = "/smartrotom/img/sprites"

const indexedImages = {} as { [key: string]: string }
const indexedSprites = {} as { [key: string]: string }

export async function getPokemonImage(
  id: number,
  form: string,
  palette = "none",
  hide: boolean,
  pokedexData: PokedexData,
) {
  const status = getPokedexStatus(id, form, hide, pokedexData)
  const key = `${id}_${form}_${palette}`
  if (indexedImages[key]) {
    return {
      url: indexedImages[key],
      type: "image",
      status
    }
  }

  const { getPokemonByDex } = await usePokemonStore.getState()
  const pokemon = await getPokemonByDex(id)
  const pokemonName = pokemon?.name.toUpperCase()

  const imageFolder = palette === "shiny" ? "Front Shiny" : palette === "none" ? "Front" : ""
  const pokemonImageName = form == "base" ? pokemonName : `${pokemonName}_${form.toUpperCase()}`

  const image = `${IMAGES_BASE_URL}/${imageFolder}/${pokemonImageName}.png`

  try {
    const response = await fetch(image, { method: "HEAD" })
    if (response.ok) {
      indexedImages[key] = image
      return {
        url: image,
        type: "image",
        status,
      }
    } else {
      // If image doesn't exist, fall back to sprite
      const spriteData = await getPokemonSprite(id, form, palette, hide, pokedexData)
      return {
        ...spriteData,
        status
      }
    }
  } catch (error) {
    console.error(`Error checking image existence: ${error}`)
    // If there's an error, fall back to sprite
    const spriteData = await getPokemonSprite(id, form, palette, hide, pokedexData)
    return {
      ...spriteData,
      status
    }
  }
}

function getSpriteURL(palette: Palette, pokemonId?: number) {
  const resource = typeof palette.sprite === "string" ? palette.sprite : palette.sprite.resource
  if (pokemonId === 1022 || pokemonId === 1023) return resource.replace("/base/neon/", "/base/none/")
  if (pokemonId === 1024) return resource.replace("/stellar/", "/normal/")
  return resource
}

export async function getPokemonSprite(
  id: number,
  form: string,
  palette = "none",
  hide: boolean,
  pokedexData?: PokedexData,
) {
  const pokedexStatus = pokedexData ? getPokedexStatus(id, form, hide, pokedexData) : 0
  const key = `${id}_${form}_${palette}`
  if (indexedSprites[key]) {
    return {
      url: indexedSprites[key],
      type: "sprite",
      status: pokedexStatus,
    }
  }
  const { getPokemonByDex } = await usePokemonStore.getState()
  const pokemon = (await getPokemonByDex(id))!

  const formData = pokemon.forms.find((f) => f.name === form) || pokemon.forms[0]
  let paletteData: Palette | undefined
  const genders = formData.genderProperties ?? pokemon.forms[0].genderProperties
  genders &&
    Object.values(genders).forEach((genderProperty) => {
      genderProperty.palettes.forEach((p) => {
        if (!paletteData && p.name === palette) paletteData = p
        return
      })
    })

  if (!paletteData && genders) paletteData = genders[0]?.palettes[0]

  if (!paletteData) {
    throw new Error(`Palette data not found for palette: ${palette}`)
  }
  const sprite = getSpriteURL(paletteData, id).split(":")[1]

  const defaultUrl = `${SPRITES_BASE_URL}/pixelmon/assets/pixelmon/textures/${sprite}`
  const customUrl = `${SPRITES_BASE_URL}/resourcepack/assets/pixelmon/textures/${sprite}`

  const [preferredUrl, fallbackUrl] = "isCustom" in pokemon && pokemon.isCustom
    ? [customUrl, defaultUrl]
    : [defaultUrl, customUrl]

  try {
    const response = await fetch(preferredUrl, { method: "HEAD" })
    if (response.ok) {
      indexedSprites[key] = preferredUrl
      return {
        url: preferredUrl,
        type: "sprite",
        status: pokedexStatus,
      }
    } else {
      indexedSprites[key] = fallbackUrl
      return {
        url: fallbackUrl,
        type: "sprite",
        status: pokedexStatus,
      }
    }
  } catch (error) {
    console.error(`Error checking sprite existence: ${error}`)
    indexedSprites[key] = fallbackUrl
    return {
      url: fallbackUrl,
      type: "sprite",
      status: pokedexStatus,
    }
  }
}

export function getDisplayStatus(pokemonId: number, form: string, hide: boolean): boolean {
  if (!hide && pokemonId < 2000) return true
  const pokedexData = usePokemonStore.getState().pokedexData;
  const seen = pokedexData?.seenPokemon || []
  const key = `${pokemonId}:${form}`
  return seen.includes(key)
}
export enum PokedexStatus {
  UNSEEN = 0,
  SEEN = 1,
  CAUGHT = 2,
  SHINY = 3,
}

export const PILL_STATUS: Record<PokedexStatus, DexStatus> = {
  [PokedexStatus.UNSEEN]: "unknown",
  [PokedexStatus.SEEN]: "seen",
  [PokedexStatus.CAUGHT]: "caught",
  [PokedexStatus.SHINY]: "shiny",
}

export function getPokedexStatus(
  pokemonId: number,
  form: string,
  hide: boolean,
  pokedexData: PokedexData,
): PokedexStatus {
  const seen = pokedexData?.seenPokemon
  const caught = pokedexData?.caughtPokemon
  const key = `${pokemonId}:${form}`
  if (caught.includes(key)) return PokedexStatus.CAUGHT
  if (seen.includes(key)) return PokedexStatus.SEEN
  return PokedexStatus.UNSEEN
}

export async function getItemSprite(name: string) {
  const res = await PokemonService.getItemSprite(name)
  if (!res.success || !res.data) return null
  return res.data
}

export function getPokemonName(name: string, t: any) {
  return t(`pixelmon_${name.toLocaleLowerCase().replace(" ", "_")}`)
}

export function getPokemonId(name: string, form: string) {
  if (typeof name !== "string" || typeof form !== "string") {
    throw new Error("Both name and form must be strings")
  }

  return `${name.toLowerCase()}_${form.toLowerCase()}`
}

/**
 * `form_<id>` label, or the raw id when the catalogue has no such key — an unknown
 * form id reads as itself instead of a raw `pokedex.form_xyz` missing-key string.
 * Translators without `has` (none today) keep the old unguarded behaviour.
 */
function formLabel(form: string, t: any): string {
  const key = `form_${form}`
  if (typeof t?.has === "function" && !t.has(key)) return form === "base" ? "" : form
  return t(key)
}

export function getPokemonNameAndForm(name: string, form: string, t: any) {
  return t(`form`, { pokemon: getPokemonName(name, t), form: formLabel(form, t) })
}

export function getForm(form: string, t: any) {
  return formLabel(form || "base", t)
}

export function getFormIndex(pokemon: Pokemon, formName: string) {
  return pokemon.forms.findIndex((form) => form.name == formName)
}

// Damage dealt by a move of a certain type to a pokemon of a certain type.
// Canonical implementation from @boffmedia/pokemon-identity.
// Lowercased for compatibility with the existing code that iterates over typeChart keys.
export const typeChart = Object.fromEntries(
  Object.entries(TYPE_EFF).map(([key, value]) => [
    key.toLowerCase(),
    Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k.toLowerCase(), v])
    )
  ])
) as { [key: string]: { [key: string]: number } }

export function getEffectifity(moveType: string, targetType: string) {
  return typeChart[moveType.toLowerCase()][targetType] || 1
}

export function getPokemonDefense(type1: string, type2 = "") {
  const result = {} as { [key: string]: number }

  for (const type in typeChart) {
    const type1Effectiveness = typeChart[type][type1.toLowerCase()] ?? 1
    const type2Effectiveness = typeChart[type][type2.toLowerCase()] ?? 1

    result[type] = type1Effectiveness * type2Effectiveness
  }
  return result
}

export function getPokemonCoverage(type1: string, type2 = "") {
  const result = {} as { [key: string]: number }

  for (const type in typeChart) {
    const type1Effectiveness = getEffectifity(type1, type) || 1
    const type2Effectiveness = type2 != "" ? (getEffectifity(type2, type) ?? 1) : 0
    result[type] = type1Effectiveness > type2Effectiveness ? type1Effectiveness : type2Effectiveness
  }

  return result
}

export function getFormName(pokemon: Pokemon, formIndex: number) {
  return pokemon.forms[formIndex].name || "base"
}

export function getPokemonNameFromIdAndForm(id: number, form: string, pokemon: PokemonType) {
  return pokemon?.name || ""
}

export function getDisplayName(
  name: string,
  id: number,
  form: string,
  palette: string,
  hide: boolean,
  t: any,
) {
  if (!getDisplayStatus(id, form, hide)) return "???"

  //if (form.includes('segment')) form = 'base';
  const formDisplay = form !== "base" ? formLabel(form, t) : ""
  const paletteDisplay = palette !== "none" ? t(`palette_${palette}`) : ""
  return `${name}${formDisplay ? ` ${formDisplay}` : ""}${paletteDisplay ? ` ${paletteDisplay}` : ""}`
}

export function getVisibility(status: PokedexStatus, hideCaught: boolean, hideSeen: boolean) {
  if (hideCaught && status === PokedexStatus.CAUGHT) return false
  if (hideSeen && status === PokedexStatus.SEEN) return false
  return true
}


export type SpriteVisibility = "hidden" | "silhouette" | "revealed"

/**
 * The single rule deciding what a sprite shows for a (dex, form) status. PokemonSprite and the
 * 3D toggle both read it, so 3D is offered exactly when the sprite would be revealed.
 */
export function spriteVisibility(
  status: PokedexStatus,
  { hide = false, hideCaught = false, hideSeen = false }: { hide?: boolean; hideCaught?: boolean; hideSeen?: boolean },
): SpriteVisibility {
  if (!getVisibility(status, hideCaught, hideSeen)) return "hidden"
  return status === PokedexStatus.UNSEEN && hide ? "silhouette" : "revealed"
}

type PaletteTranslator = { (key: string): string; has: (key: string) => boolean }

/** Localised palette name; falls back to a title-cased name, never the raw id. */
export function paletteLabel(t: PaletteTranslator, name: string): string {
  const key = `palette_${name}`
  if (t.has(key)) return t(key)
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}
