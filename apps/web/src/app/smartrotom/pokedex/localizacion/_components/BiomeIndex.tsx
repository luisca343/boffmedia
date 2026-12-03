"use client"
import { useMemo, useState } from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { SearchField } from "../../_components/SearchField"
import { ScreenMessage } from "../../_components/ScreenState"
import { resolveBiome } from "../../_data/biomes"

export type BiomeRow = { id: string; name: string; count: number }

/**
 * What a biome id is, for the player: a real biome they can stand in, one of our villages, an
 * Ultra Space world, or a Pixelmon spawn group (a bare id like `swamps` that covers several
 * biomes). The API returns all four in one list, which is why "Bosques" and "Bosque" sat next to
 * each other with no way to tell a group from a place.
 */
type Section = "world" | "villages" | "ultra" | "groups"
const SECTION_ORDER: Section[] = ["world", "villages", "ultra", "groups"]

function sectionOf(id: string): Section {
  if (!id.includes(":")) return "groups"
  if (id.startsWith("teras:pueblo_")) return "villages"
  if (id.startsWith("pixelmon:ultra_")) return "ultra"
  return "world"
}

/** Lower-case, accent-free, so "oceano" finds "Océano". */
function fold(s: string) {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

function href(id: string) {
  // A slash in the id (`terralith:cave/fungal_caves`) has to stay a real path separator - %2F
  // gets normalised and redirected - so the route is a catch-all and only each segment is encoded.
  return `/smartrotom/pokedex/localizacion/${id.split("/").map(encodeURIComponent).join("/")}`
}

export function BiomeIndex({ biomes }: { biomes: BiomeRow[] }) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const [query, setQuery] = useState("")

  const sections = useMemo(() => {
    const collator = new Intl.Collator(locale, { sensitivity: "base" })
    // Vanilla and Terralith both ship e.g. "Deep Warm Ocean": when a name repeats inside a
    // section, the non-vanilla copy says where it comes from.
    const seen = new Map<string, number>()
    for (const b of biomes) seen.set(`${sectionOf(b.id)}|${b.name}`, (seen.get(`${sectionOf(b.id)}|${b.name}`) ?? 0) + 1)
    const q = fold(query.trim())
    const out = new Map<Section, (BiomeRow & { source?: string })[]>()
    for (const b of biomes) {
      if (q && !fold(b.name).includes(q)) continue
      const s = sectionOf(b.id)
      const ns = b.id.split(":")[0]
      const source = (seen.get(`${s}|${b.name}`) ?? 0) > 1 && ns !== "minecraft" ? ns.charAt(0).toUpperCase() + ns.slice(1) : undefined
      out.set(s, [...(out.get(s) ?? []), { ...b, source }])
    }
    return SECTION_ORDER.filter((s) => out.has(s)).map(
      // Most Pokémon first; equal counts fall back to the name so the order is stable.
      (s) => [s, out.get(s)!.sort((a, b) => b.count - a.count || collator.compare(a.name, b.name))] as const,
    )
  }, [biomes, query, locale])

  return (
    <div className="flex flex-col gap-7">
      <div className="max-w-md">
        <SearchField value={query} onChange={setQuery} placeholder={t("localizacion_search")} />
      </div>

      {sections.length === 0 && <ScreenMessage title={t("localizacion_search_empty", { query: query.trim() })} />}

      {sections.map(([section, rows]) => (
        <section key={section} aria-labelledby={`biomes-${section}`} className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-1 border-b border-white/[0.08] pb-2">
            <h2 id={`biomes-${section}`} className="m-0 flex items-baseline gap-2 font-pk-display text-[1rem] font-semibold text-pk-surface-50">
              {t(`localizacion_section_${section}`)}
              <span className="font-pk-mono text-[0.75rem] font-normal text-pk-surface-500">{rows.length}</span>
            </h2>
            {section === "groups" && <p className="m-0 text-[0.8125rem] text-pk-surface-400">{t("localizacion_groups_hint")}</p>}
          </div>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-1.5 p-0">
            {rows.map((b) => (
              <li key={b.id}>
                <Link
                  href={href(b.id)}
                  className="group flex h-full items-center gap-3 rounded-lg bg-white/[0.025] py-2.5 pl-3 pr-3 transition-colors hover:bg-white/[0.055] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pk-primary-300"
                >
                  {/* The terrain family's colour, as a short mark: it groups oceans, forests and
                      snow at a glance without colouring the tile. */}
                  <span aria-hidden="true" className="h-6 w-[3px] shrink-0 rounded-full" style={{ background: resolveBiome(b.id).color }} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="line-clamp-2 break-words text-[0.9375rem] font-medium leading-snug text-pk-surface-50">
                      {b.name}
                    </span>
                    {b.source && <span className="text-[0.75rem] text-pk-surface-500">{b.source}</span>}
                  </span>
                  <span className="shrink-0 font-pk-mono text-[0.8125rem] tabular-nums text-pk-surface-300">
                    {b.count}
                    <span className="sr-only"> {t("localizacion_pokemon")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
