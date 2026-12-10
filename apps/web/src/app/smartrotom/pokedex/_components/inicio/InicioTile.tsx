"use client"

import { memo } from "react"
import { useLocale, useTranslations } from "next-intl"
import { PokemonSprite } from "../PokemonSprite"
import { FollowMark } from "../DexBrand"
import type { PossibleSpawn } from "../PossibleSpawns"
import { RARITY_META } from "../../_utils/dexMeta"
import { artBox, type Geometry } from "../../_utils/boardFit"
import { classifyRarity, formatPct, spawnKey, spawnLabel } from "../../_utils/spawnRarity"

// PokedexStatus: UNSEEN 0, SEEN 1, CAUGHT 2, SHINY 3. Plain numbers keep this file off the store imports.
const UNSEEN = 0
const SEEN = 1

export type TileStatus = number | null | "loading"

export type TileFit = Pick<Geometry, "step" | "th" | "txt">

const REGIONAL = / (de (?:Alola|Galar|Hisui|Paldea))$/

/** A regional name goes on two lines: the species, then «de Alola» smaller underneath. */
function nameParts(name: string): [string, string] {
  const m = REGIONAL.exec(name)
  return m ? [name.slice(0, m.index), m[1]] : [name, ""]
}

let measurer: CanvasRenderingContext2D | null | undefined
function textWidth(text: string, px: number, weight: number): number {
  if (measurer === undefined) measurer = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d")
  if (!measurer) return text.length * px * 0.58
  measurer.font = `${weight} ${px}px "IBM Plex Sans", sans-serif`
  return measurer.measureText(text).width
}

type Props = {
  spawn: PossibleSpawn
  /** null = no player data (no mark); "loading" = the mark slot is reserved but empty. */
  status: TileStatus
  followed: boolean
  selected: boolean
  isNew: boolean
  fit: TileFit
  /** Outside the game: the sample reading, no chance and no tier. */
  sample: boolean
  tabIndex: 0 | -1
  /** Both report the tile's key, so the callbacks can be shared by every tile. */
  onSelect: (key: string) => void
  onPreview: (key: string) => void
}

/**
 * One signal on the board. It says what it is by shape and words, never by colour alone: the mark
 * is filled (caught), a ring (seen) or dashed (not seen); a followed one carries a small bookmark in
 * its corner; a new one wears a dashed outline. An unseen one is a silhouette and ???, and its name
 * is said nowhere: not in the label, not in a title.
 */
function InicioTileView({ spawn, status, followed, selected, isNew, fit, sample, tabIndex, onSelect, onPreview }: Props) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const key = spawnKey(spawn)
  const form = spawn.form || "base"
  const unseen = status === UNSEEN
  const tier = classifyRarity(spawn.percentage)
  const rarity = t(RARITY_META[tier].labelKey)
  const pct = formatPct(spawn.percentage, locale)
  const no = String(spawn.dex).padStart(4, "0")
  const name = spawnLabel(t, spawn, unseen)

  const [base, region] = unseen ? [name, ""] : nameParts(name)
  const wide = fit.txt === 2 && !unseen && !region && textWidth(base, 12.5, 500) > fit.step - 10
  const sub = fit.txt === 2 && (Boolean(region) || wide)
  const [aw, ah] = artBox(fit, sub)
  const art = Math.max(16, Math.min(aw, ah))

  const statusWord = typeof status === "number" && status !== UNSEEN ? t(status === SEEN ? "dexStatus.seen" : status === 2 ? "dexStatus.caught" : "dexStatus.shiny") : null
  const parts: string[] = []
  if (sample) parts.push(unseen ? t("inicio.tileAriaSample", { name: t("hero.dexNumber", { dex: no }) }) : t("inicio.tileAriaSample", { name }))
  else if (unseen) parts.push(t("inicio.tileAriaUnseen", { no, rarity, pct }))
  else parts.push(t("inicio.tileAria", { name, rarity, pct }))
  if (statusWord) parts.push(statusWord)
  if (followed) parts.push(t("panel.following"))
  if (isNew) parts.push(t("inicio.tileNew"))

  const markClass =
    status === SEEN
      ? "border-2 border-pk-mark-seen"
      : status === UNSEEN
        ? "border-2 border-dashed border-pk-mark-unseen"
        : typeof status === "number"
          ? "bg-pk-mark-caught"
          : ""

  return (
    <div
      role="option"
      id={`ini-t-${key.replace(/[^a-z0-9]/gi, "_")}`}
      data-key={key}
      aria-selected={selected}
      aria-label={parts.join(", ")}
      tabIndex={tabIndex}
      onClick={() => onSelect(key)}
      onFocus={() => onPreview(key)}
      onMouseEnter={() => onPreview(key)}
      className={`pk-nb-tile cursor-pointer focus-visible:z-10 ${fit.step <= 48 ? "is-xs" : ""} ${selected ? "is-sel" : ""} ${isNew ? "is-new" : ""} ${unseen ? "is-un" : ""}`}
    >
      {status !== null && <i aria-hidden="true" className={`pk-nb-mk ${markClass}`} />}
      {followed && (
        <span className="pk-nb-fol">
          <FollowMark size={fit.step <= 48 ? 12 : 14} />
        </span>
      )}
      <span aria-hidden="true" className={`pk-nb-art grid flex-none place-items-center overflow-hidden ${unseen ? "[filter:invert(.3)]" : ""}`} style={{ width: fit.step - 8, height: ah }}>
        <PokemonSprite id={spawn.dex} form={form} palette={spawn.palette || "none"} width={art} height={art} forceBlack={unseen} />
      </span>
      {fit.txt === 2 && (
        <span aria-hidden="true" className="flex w-full min-w-0 flex-col items-center">
          <b className={`pk-nb-name block max-w-full text-center text-[12.5px] font-medium text-pk-tx-1 ${wide ? "line-clamp-2 break-words leading-[13.5px]" : "whitespace-nowrap leading-[15px]"}`}>{base}</b>
          {region && <span className="block max-w-full whitespace-nowrap text-center text-[12px] leading-[12px] text-pk-tx-2">{region}</span>}
        </span>
      )}
      {fit.txt >= 1 && !sample && (
        <small aria-hidden="true" className="mt-auto block whitespace-nowrap text-[12px] font-medium leading-[14px] tabular-nums text-pk-tx-2">
          {pct} %
        </small>
      )}
      {isNew && fit.txt >= 1 && <em aria-hidden="true" className="pk-nb-newtag">{t("inicio.newTag")}</em>}
    </div>
  )
}

export const InicioTile = memo(InicioTileView)

/** Five pips: as many filled as the tier's rank, the rest an outline. Decorative; the tier's name sits beside it. */
export function RarityPips({ tier }: { tier: ReturnType<typeof classifyRarity> }) {
  const { fg, weight } = RARITY_META[tier]
  return (
    <span aria-hidden="true" className="inline-flex flex-none items-center gap-[2px]">
      {[1, 2, 3, 4, 5].map((n) => (
        <i
          key={n}
          className={`block h-[10px] w-[5px] rounded-[1px] ${n <= weight ? "" : "border border-pk-tx-3"}`}
          style={n <= weight ? { background: fg } : undefined}
        />
      ))}
    </span>
  )
}

/** A signal's entry, opened at Área (the spawns section). */
export function entryHref(spawn: Pick<PossibleSpawn, "dex" | "form">): string {
  return `/smartrotom/pokedex/entrada/${spawn.dex}/${spawn.form || "base"}#spawns`
}
