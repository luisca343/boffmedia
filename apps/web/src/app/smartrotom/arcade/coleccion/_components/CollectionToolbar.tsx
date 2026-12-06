"use client"

import { useTranslations } from "next-intl"
import { RARITY_ORDER, raritySkin, type ItemRarity } from "../../_utils/rarity"
import { Icon, Input, Panel, Segmented, type SegmentedOption } from "../../_components/ui"
import type { RarityFilter } from "../_hooks/useCollectionFilter"

/** The API's five real tiers — `mythic` exists only as a showcase skin. */
const RARITIES: ItemRarity[] = RARITY_ORDER.filter((r) => r !== "mythic") as ItemRarity[]

/** The ladder's hues as token classes (literal, so Tailwind compiles them). */
const RARITY_ACTIVE: Record<ItemRarity, string> = {
  common: "border-white/30 bg-white/[.10] text-ar-ink",
  uncommon: "border-ar-lime/50 bg-ar-lime/[.14] text-ar-lime",
  rare: "border-ar-cyan/50 bg-ar-cyan/[.14] text-ar-cyan",
  epic: "border-ar-violet/50 bg-ar-violet/[.18] text-ar-violet-2",
  legendary: "border-ar-amber/55 bg-ar-amber/[.16] text-ar-amber",
}

export interface CollectionToolbarProps {
  search: string
  onSearch: (value: string) => void
  rarity: RarityFilter
  onRarity: (value: RarityFilter) => void
  type: string
  onType: (value: string) => void
  /** The item types actually present in the inventory — never a fixed list. */
  types: string[]
}

export function CollectionToolbar({
  search,
  onSearch,
  rarity,
  onRarity,
  type,
  onType,
  types,
}: CollectionToolbarProps) {
  const t = useTranslations("arcade")

  const typeLabel: Record<string, string> = {
    item: t("coleccion.toolbar.typeItems"),
    pokemon: t("coleccion.toolbar.pokemon"),
    mina: t("coleccion.toolbar.typeMine"),
    box: t("coleccion.toolbar.typeBoxes"),
  }

  const typeOptions: SegmentedOption<string>[] = [
    { value: "all", label: t("coleccion.toolbar.all") },
    ...types.map((value) => ({ value, label: typeLabel[value] ?? value })),
  ]

  const rarityOptions: SegmentedOption<string>[] = [
    { value: "all", label: t("coleccion.toolbar.allRarities") },
    ...RARITIES.map((r) => ({
      value: r,
      label: t(raritySkin(r).nameKey),
      activeClassName: RARITY_ACTIVE[r],
    })),
  ]

  return (
    <Panel tone="void" tight className="mb-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[12.5rem] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ar-ink-muted">
            <Icon.Search s={14} />
          </span>
          <Input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={t("coleccion.toolbar.searchPlaceholder")}
            aria-label={t("coleccion.toolbar.searchAriaLabel")}
            className="pl-9"
          />
        </div>

        {types.length > 1 && (
          <Segmented options={typeOptions} value={type} onChange={onType} label={t("coleccion.toolbar.typeLabel")} />
        )}
      </div>

      <div className="mt-2.5">
        <Segmented
          options={rarityOptions}
          value={rarity}
          onChange={(value) => onRarity(value as RarityFilter)}
          label={t("coleccion.toolbar.rarityLabel")}
        />
      </div>
    </Panel>
  )
}
