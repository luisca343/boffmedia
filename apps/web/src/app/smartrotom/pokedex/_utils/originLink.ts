import type { Pokemon } from "@/types/Pokemon"

/**
 * The `?desde=` param of a move or ability page (OI-04): where the player came from, written as
 * `{dex}/{form}#{section}` (URL-encoded as one value). Anything that does not name a species and form
 * of the catalogue and a known section is ignored, so a hand-edited link never builds a broken back link.
 */
export const ORIGIN_SECTIONS = ["info", "spawns", "evo", "breeding", "stats", "effect", "moves", "variants"] as const
export type OriginSection = (typeof ORIGIN_SECTIONS)[number]

export type Origin = { dex: number; form: string; section: OriginSection; name: string }

const PATTERN = /^(\d{1,4})\/([^/#?\s]{1,40})#([a-z]{2,10})$/

export function originParam(dex: number, form: string, section: OriginSection): string {
  return encodeURIComponent(`${dex}/${form || "base"}#${section}`)
}

export function parseOrigin(raw: string | null | undefined, catalogue: Pokemon[]): Origin | null {
  const match = PATTERN.exec(raw ?? "")
  if (!match) return null
  const dex = Number(match[1])
  const form = match[2]
  const section = match[3] as OriginSection
  if (!(ORIGIN_SECTIONS as readonly string[]).includes(section)) return null
  const species = catalogue.find((p) => p.dex === dex)
  if (!species) return null
  if (form !== "base" && !species.forms?.some((f) => f.name === form)) return null
  return { dex, form, section, name: species.name }
}

/** The entry URL the back link returns to: the same species, form and section. */
export function originHref(origin: Origin): string {
  const form = origin.form === "base" ? "" : `/${encodeURIComponent(origin.form)}`
  return `/smartrotom/pokedex/entrada/${origin.dex}${form}#${origin.section}`
}
