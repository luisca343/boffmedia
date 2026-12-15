"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { levelOf } from "../../_utils/album"
import { RARITY_ORDER, type ItemRarity } from "../../_utils/rarity"
import { Icon, Input } from "../../_components/ui"
import type { RarityFilter, TypeFilter } from "../_hooks/useCollectionFilter"

/** The API's five real tiers: `mythic` exists only as a showcase skin. */
const RARITIES = RARITY_ORDER.filter((r) => r !== "mythic") as ItemRarity[]
const TYPES: TypeFilter[] = ["all", "item", "pokemon"]

export interface CollectionToolbarProps {
  search: string
  onSearch: (value: string) => void
  type: TypeFilter
  onType: (value: TypeFilter) => void
  rarity: RarityFilter
  onRarity: (value: RarityFilter) => void
}

const CHIP = "min-h-9 rounded-full border-2 px-3 font-ar text-[14px] font-semibold arq-699:min-h-11"

/** Search, Todo / Objetos / Pokémon and the rarity chips: all client-side over the stacks. */
export function CollectionToolbar({ search, onSearch, type, onType, rarity, onRarity }: CollectionToolbarProps) {
  const t = useTranslations("arcade")

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-[13.75rem] flex-1">
        <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ar-dim">
          <Icon.Search s={16} />
        </span>
        <Input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t("coleccion.toolbar.searchPlaceholder")}
          aria-label={t("coleccion.toolbar.searchAriaLabel")}
          className="pl-10"
        />
      </div>

      <div role="group" aria-label={t("coleccion.toolbar.typeLabel")} className="flex flex-wrap gap-1.5">
        {TYPES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={type === value}
            onClick={() => onType(value)}
            className={cn(
              CHIP,
              type === value
                ? "border-ar-ink bg-ar-ink text-ar-bg"
                : "border-ar-line bg-ar-bg-2 text-ar-ink hover:bg-ar-hover",
            )}
          >
            {t(`coleccion.toolbar.type.${value}`)}
          </button>
        ))}
      </div>

      <div role="group" aria-label={t("coleccion.toolbar.rarityLabel")} className="flex w-full flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={rarity === "all"}
          onClick={() => onRarity("all")}
          className={cn(
            CHIP,
            rarity === "all"
              ? "border-ar-ink bg-ar-ink text-ar-bg"
              : "border-ar-line bg-ar-bg-2 text-ar-ink hover:bg-ar-hover",
          )}
        >
          {t("coleccion.toolbar.allRarities")}
        </button>
        {RARITIES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rarity === value}
            onClick={() => onRarity(value)}
            data-r={levelOf(value)}
            className={cn(
              "ar-rar",
              CHIP,
              rarity === value
                ? "border-[color:rgb(var(--ar-rc))] bg-[color:var(--ar-rcd)] text-white"
                : "border-[color:rgb(var(--ar-rc))] bg-ar-bg-2 text-[color:rgb(var(--ar-rc))] hover:bg-ar-hover",
            )}
          >
            {t(`rarity.${value}`)}
          </button>
        ))}
      </div>
    </div>
  )
}
