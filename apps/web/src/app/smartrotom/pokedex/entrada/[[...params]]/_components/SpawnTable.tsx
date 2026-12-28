"use client"
import { SpawnInfo } from "../../../_types/spawnInfo"
import { useTranslations } from "next-intl"
import { MapPinIcon } from "@boffmedia/ui"
import { RARITY_META } from "../../../_utils/dexMeta"
import { readBiomeKeys, getTranslatedBiomeName, isVisibleBiome } from "@/utils/pokemonTranslations"

export function SpawnTable({ spawns }: { spawns: SpawnInfo[] }) {
  const t = useTranslations("pokedex")

  // A spawn that had biome conditions but has none left after filtering is
  // unreachable on this server - every biome it named is in a disabled
  // dimension or a mod we do not run. Rendering it as "unknown biome" would
  // claim the Pokemon spawns somewhere it does not. Spawns with no biome
  // condition at all are unrestricted and always kept.
  const visibleSpawns = spawns.filter((spawn) => {
    const biomes = readBiomeKeys(spawn.condition)
    return biomes.length === 0 || biomes.some(isVisibleBiome)
  })

  function getRarityMeta(rarity: number) {
    if (rarity < 1) return RARITY_META.legendary
    if (rarity <= 10) return RARITY_META.ultra
    if (rarity <= 100) return RARITY_META.rare
    if (rarity <= 200) return RARITY_META.uncommon
    return RARITY_META.common
  }

  if (visibleSpawns.length === 0) {
    return (
      <div className="flex items-start gap-3 border-y border-white/[0.06] py-5">
        <MapPinIcon className="mt-0.5 h-5 w-5 shrink-0 text-pk-surface-500" />
        <div>
          <div className="text-[0.9375rem] font-medium text-pk-surface-200">{t("spawn_no_appearances")}</div>
          <div className="mt-1 text-[0.8125rem] text-pk-surface-400">{t("spawn_wild_message")}</div>
        </div>
      </div>
    )
  }

  // Location first (where to go), then conditions (when/how), then rarity. `spawn.rarity` is
  // Pixelmon's relative spawn WEIGHT, not a chance: it is labelled as a weight, never as a %.
  return (
    <ul className="m-0 list-none divide-y divide-white/[0.06] border-y border-white/[0.06] p-0">
      {visibleSpawns.map((spawn, index) => {
        const meta = getRarityMeta(spawn.rarity)
        const biomas = readBiomeKeys(spawn.condition)
          .filter(isVisibleBiome)
          .map((biome) => getTranslatedBiomeName(biome, t))

        // Times and location types are Pixelmon enums; their labels live in spawns.json. An enum
        // the file doesn't know yet shows as-is rather than as a raw message key.
        const label = (raw: string) => (t.has(raw.toLowerCase()) ? t(raw.toLowerCase()) : raw)
        const times = spawn.condition?.times?.map(label) || [t("spawn_any_time")]
        const method = spawn.stringLocationTypes?.[0] ? label(spawn.stringLocationTypes[0]) : t("spawnTable.methodGround")
        const levels = `${spawn.minLevel}-${spawn.maxLevel}`
        const conditions = [method, t("spawnTable.levelRange", { range: levels }), times.join(", ")]

        return (
          <li
            key={`${spawn.spawnType}-${index}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3"
          >
            <div className="min-w-0">
              <div className="flex items-start gap-2 text-[0.9375rem] font-semibold leading-snug text-pk-surface-50">
                <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-pk-surface-500" />
                <span>{biomas.join(", ") || t(spawn.spawnType === "caverock" ? "spawn_any_cave" : "spawn_unknown_biome")}</span>
              </div>
              <ul className="m-0 mt-1.5 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 pl-6 text-[0.75rem] text-pk-surface-300">
                {conditions.map((c, i) => (
                  <li key={i} className="flex items-center gap-3">
                    {i > 0 && <span aria-hidden="true" className="h-3 w-px bg-white/[0.12]" />}
                    {c}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col items-end gap-0.5 text-right">
              <span
                className="rounded px-1.5 py-0.5 text-[0.75rem] font-semibold"
                style={{ color: meta.fg, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${meta.fg} 45%, transparent)` }}
              >
                {t(meta.labelKey)}
              </span>
              <span className="font-pk-mono text-[0.75rem] tabular-nums text-pk-surface-400" title={t("spawnTable.weightHint")}>
                {t("spawnTable.weight", { weight: spawn.rarity })}
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
