"use client"

import Link from "next/link"
import type { CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { PokemonSprite } from "./PokemonSprite"
import { PokeballIcon } from "./ui"
import { PokedexStatus } from "../dexUtils"
import { RARITY_META, STATUS_META } from "../_utils/dexMeta"
import { classifyRarity, formatPercentage, spawnLabel, type RarityTier } from "../_utils/spawnRarity"
import type { PossibleSpawn } from "./PossibleSpawns"

/**
 * One spawn or possible encounter — the same tile on the home radar, Nearby Spawns and biome
 * pages, and the same grammar as the index tile: number + status on top, sprite, name, then
 * rarity. The tile itself stays neutral; colour only marks the rarity tier and the
 * registration status. Never-seen entries are a contoured silhouette, "???" and a "New" mark.
 */
export function SpawnTile({
  spawn,
  status,
  tier = classifyRarity(spawn.percentage),
  index = 0,
  sample = false,
  showTier = true,
  markNew = true,
}: {
  spawn: PossibleSpawn
  status: PokedexStatus
  tier?: RarityTier
  /** Position in the grid, for the staggered entrance (home and Nearby Spawns only). */
  index?: number
  /** Placeholder data outside the game: its tiers and percentages are not real, so they are not shown. */
  sample?: boolean
  /** Off where the grid is already grouped under rarity headings (biome pages): the % stays. */
  showTier?: boolean
  /** Off where the screen states progress itself; on a page of all-unseen tiles a "New" on each says nothing. */
  markNew?: boolean
}) {
  const t = useTranslations("pokedex")
  const form = spawn.form || "base"
  const unseen = status === PokedexStatus.UNSEEN
  const shiny = status === PokedexStatus.SHINY
  const caught = status === PokedexStatus.CAUGHT || shiny
  const meta = RARITY_META[tier]
  const name = spawnLabel(t, spawn, unseen)
  const pct = formatPercentage(spawn.percentage)
  const statusLabel = t(STATUS_META[shiny ? "shiny" : caught ? "caught" : unseen ? "unknown" : "seen"].labelKey)
  const label = sample ? `${name} · ${statusLabel}` : `${t("home.spawns.tileAria", { name, rarity: t(meta.labelKey), pct })} · ${statusLabel}`

  return (
    <Link
      href={`/smartrotom/pokedex/entrada/${spawn.dex}/${form}`}
      aria-label={label}
      title={label}
      className={`dex-rise group flex h-full flex-col items-center gap-1 rounded-lg px-2 pb-2.5 pt-2 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pk-primary-300 ${
        unseen ? "bg-white/[0.015]" : "bg-white/[0.03]"
      }`}
      style={{ "--i": Math.min(index, 24) } as CSSProperties}
    >
      <span aria-hidden="true" className="flex w-full items-center justify-between gap-1">
        <span className="font-pk-mono text-[0.625rem] tabular-nums text-pk-surface-500">#{String(spawn.dex).padStart(4, "0")}</span>
        {unseen ? (
          markNew && <span className="rounded bg-pk-primary-400/[0.16] px-1 py-px text-[0.5625rem] font-semibold uppercase tracking-[0.04em] text-pk-primary-200">
            {t("spawntile_new")}
          </span>
        ) : (
          <span style={{ color: shiny ? STATUS_META.shiny.fg : caught ? STATUS_META.caught.fg : STATUS_META.seen.fg }}>
            <PokeballIcon size={13} />
          </span>
        )}
      </span>
      <PokemonSprite
        id={spawn.dex}
        form={form}
        palette={spawn.palette || "none"}
        width={56}
        height={56}
        hide={true}
        showStatus={false}
        className="transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none"
      />
      <span className={`line-clamp-2 w-full break-words text-center text-[0.8125rem] font-medium leading-tight ${unseen ? "text-pk-surface-400" : "text-pk-surface-50"}`}>
        {name}
      </span>
      {!sample && (
        <span aria-hidden="true" className="mt-auto flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 pt-0.5">
          {showTier && (
            <span
              className="rounded px-1 py-px font-pk-mono text-[0.5625rem] font-semibold uppercase tracking-[0.06em]"
              style={{ color: meta.fg, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${meta.fg} 45%, transparent)` }}
            >
              {t(meta.labelKey)}
            </span>
          )}
          <span className="font-pk-mono text-[0.6875rem] tabular-nums text-pk-surface-300">{pct}%</span>
        </span>
      )}
    </Link>
  )
}
