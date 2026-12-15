"use client"

import { useEffect } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpFormat, WpRarity } from "../_types/market.types"
import type { MarketFilters } from "../_hooks/useMarketUrl"
import { fmt } from "../_utils/format"
import { ALL_TYPES, typeTcClass } from "../_utils/typeColors"
import { PRICE_CAP, useRailDraft } from "../_stores/filterStore"
import { useTypeName } from "../_hooks/useTypeName"
import { Button, Checkbox, Icon } from "./ui"

const FORMATS: WpFormat[] = ["fixed", "auction", "offer", "trade"]
const RARITIES: WpRarity[] = ["comun", "raro", "epico", "legendario"]
const SPECIALS = [
  { key: "shiny", labelKey: "filters.shinyOnly" },
  { key: "legendary", labelKey: "filters.legendaryOnly" },
  { key: "perfect", labelKey: "filters.perfectIv" },
] as const

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

/**
 * The discovery rail. Every filter is written to the URL as it is changed (the feed
 * refetches with the previous page kept on screen); the price slider holds a draft while
 * it is dragged and commits on release, so a drag is one request, not one per tick.
 *
 * At `wpq-md` and below the rail turns into a drawer behind «Filtros» (`wp-fopen` on the
 * parent): the head, the foot with «Ver N anuncios» and the scrim only exist in that mode.
 */
export function FilterRail({
  state,
  setFilters,
  clearFilters,
  total,
  onClose,
}: {
  state: MarketFilters
  setFilters: (patch: Partial<MarketFilters>) => void
  clearFilters: () => void
  /** Results for the current filters, for the drawer's «Ver N anuncios»; `null` while unknown. */
  total: number | null
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  const typeName = useTypeName()
  // Rarity, specials and type describe a Pokémon: on the Objetos tab they could never match.
  const monFilters = state.tipo !== "objeto"
  const draftMax = useRailDraft((s) => s.priceMax)
  const setDraftMax = useRailDraft((s) => s.setPriceMax)
  const resetDraft = useRailDraft((s) => s.reset)

  // The draft follows the URL (Back, «Quitar todos», a chip removed).
  useEffect(() => {
    resetDraft({ priceMax: state.max ?? PRICE_CAP })
  }, [state.max, resetDraft])

  const commitPrice = () => setFilters({ max: draftMax >= PRICE_CAP ? null : draftMax })

  return (
    <>
      <aside className="wp-rail" aria-label={t("rail.title")}>
        <div className="wp-rail-head">
          <h2 className="wp-hd wp-grow" style={{ fontSize: 19 }}>
            {t("rail.title")}
          </h2>
          <button type="button" className="wp-ibtn wp-sm" aria-label={t("rail.close")} onClick={onClose}>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="wp-grp">
          <h3>{t("rail.format")}</h3>
          {FORMATS.map((f) => (
            <Checkbox
              key={f}
              on={state.formats.includes(f)}
              onChange={() => setFilters({ formats: toggle(state.formats, f) })}
            >
              {t(`status.format.${f}.label`)}
            </Checkbox>
          ))}
        </div>

        <div className="wp-grp">
          <h3>{t("filters.sectionMaxPrice")}</h3>
          <input
            type="range"
            min={500}
            max={PRICE_CAP}
            step={500}
            aria-label={t("filters.sectionMaxPrice")}
            value={draftMax}
            onChange={(e) => setDraftMax(Number(e.target.value))}
            onPointerUp={commitPrice}
            onKeyUp={commitPrice}
            onBlur={commitPrice}
            className="w-full accent-[rgb(var(--wp-accent))]"
          />
          <span className="wp-muted" style={{ fontWeight: 600, fontSize: 13 }}>
            {draftMax >= PRICE_CAP ? t("rail.noLimit") : t("rail.upTo", { amount: fmt(draftMax) })}
          </span>
        </div>

        {monFilters && (
          <>
            <div className="wp-grp">
              <h3>{t("filters.sectionRarity")}</h3>
              {RARITIES.map((r) => (
                <Checkbox
                  key={r}
                  on={state.rarities.includes(r)}
                  onChange={() => setFilters({ rarities: toggle(state.rarities, r) })}
                >
                  <span className={cn("wp-rar", `wp-${r}`)} style={{ fontSize: 14 }}>
                    {t(`status.rarity.${r}`)}
                  </span>
                </Checkbox>
              ))}
            </div>

            <div className="wp-grp">
              <h3>{t("filters.sectionSpecial")}</h3>
              {SPECIALS.map((sp) => {
                const on = state[sp.key]
                return (
                  <button
                    key={sp.key}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    className={cn("wp-sw", on && "wp-on")}
                    onClick={() => setFilters({ [sp.key]: !on })}
                  >
                    {t(sp.labelKey)}
                    <span className="wp-track" />
                  </button>
                )
              })}
            </div>

            <div className="wp-grp">
              <h3>{t("filters.sectionType")}</h3>
              <div className="wp-types">
                {ALL_TYPES.map((ty) => {
                  const on = state.types.includes(ty)
                  return (
                    <button
                      key={ty}
                      type="button"
                      aria-pressed={on}
                      className={cn(typeTcClass(ty), on && "wp-on")}
                      onClick={() => setFilters({ types: toggle(state.types, ty) })}
                    >
                      <i className="wp-tdot" />
                      {typeName(ty)}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        <div className="wp-rail-foot">
          <Button variant="ghost" onClick={clearFilters}>
            {t("mercado.clearAll")}
          </Button>
          <Button variant="accent" className="wp-grow" onClick={onClose}>
            {total === null ? t("rail.seeAll") : t("rail.see", { count: total })}
          </Button>
        </div>
      </aside>
      <button type="button" className="wp-rail-scrim" aria-label={t("rail.close")} onClick={onClose} />
    </>
  )
}
