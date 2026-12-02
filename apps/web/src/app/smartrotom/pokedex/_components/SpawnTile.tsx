"use client"

import Link from "next/link"
import type { CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { PokemonSprite } from "./PokemonSprite"
import { PokeballIcon } from "./ui"
import { PokedexStatus } from "../dexUtils"
import { RARITY_META } from "../_utils/dexMeta"
import { inkOn } from "../_utils/typeAccent"
import { classifyRarity, formatPercentage, spawnLabel, type RarityTier } from "../_utils/spawnRarity"
import type { PossibleSpawn } from "./PossibleSpawns"

/**
 * One live spawn. Tinted by its rarity tier (`--tier`); never-seen entries get a
 * "New" badge and a silhouette — their name stays hidden as a single "???".
 */
export function SpawnTile({
  spawn,
  status,
  tier = classifyRarity(spawn.percentage),
  index = 0,
}: {
  spawn: PossibleSpawn
  status: PokedexStatus
  tier?: RarityTier
  /** Position in the grid, for the staggered entrance. */
  index?: number
}) {
  const t = useTranslations("pokedex")
  const form = spawn.form || "base"
  const unseen = status === PokedexStatus.UNSEEN
  const caught = status === PokedexStatus.CAUGHT || status === PokedexStatus.SHINY
  const meta = RARITY_META[tier]
  const name = spawnLabel(t, spawn, unseen)
  const pct = formatPercentage(spawn.percentage)
  const label = t("home.spawns.tileAria", { name, rarity: t(meta.labelKey), pct })

  return (
    <Link
      href={`/smartrotom/pokedex/entrada/${spawn.dex}/${form}`}
      aria-label={label}
      title={label}
      className="dex-spawn-tile dex-rise"
      style={{ "--tier": meta.fg, "--tier-ink": inkOn(meta.fg), "--i": Math.min(index, 24) } as CSSProperties}
    >
      {unseen && <span className="dex-new-badge">{t("spawntile_new")}</span>}
      {caught && (
        <span className="dex-caught-mark" data-shiny={status === PokedexStatus.SHINY} aria-hidden="true">
          <PokeballIcon size={11} color="currentColor" />
        </span>
      )}
      <div className="dex-spawn-sprite">
        <PokemonSprite
          id={spawn.dex}
          form={form}
          palette={spawn.palette || "none"}
          width={56}
          height={56}
          hide={true}
          className="drop-shadow-[0_4px_5px_rgba(0,0,0,0.4)]"
        />
      </div>
      <span className="w-full truncate text-center text-xs leading-tight text-pk-surface-200">{name}</span>
      <span className="font-pk-mono text-xs font-bold tabular-nums" style={{ color: meta.fg }}>
        {pct}%
      </span>
    </Link>
  )
}
