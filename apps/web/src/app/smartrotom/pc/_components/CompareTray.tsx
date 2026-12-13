"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { usePcSection } from "../_hooks/usePcSection"
import { useMons } from "../_hooks/queries"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { TONE_TEXT } from "../_utils/tones"
import { Button, Icon, Panel, Sprite } from "./ui"

/** The Pokémon in the compare list, in order. Ids are `locId`s, looked up in the live list. */
export function useComparePicked(): Mon[] {
  const compare = usePcUi((s) => s.compare)
  const { mons } = useMons()
  return useMemo(() => {
    const byLoc = new Map<string, Mon>()
    for (const m of mons) byLoc.set(locId(m.loc), m)
    return compare.map((id) => byLoc.get(id)).filter((m): m is Mon => m !== undefined)
  }, [compare, mons])
}

/**
 * The floating comparison tray. The store holds `locId`s rather than content hashes:
 * two identical clones share a hash, and "compare this one" has to mean the one the
 * user clicked.
 */
export function CompareTray() {
  const t = useTranslations("pc")
  const names = usePcNames()
  const { section, go } = usePcSection()
  const compare = usePcUi((s) => s.compare)
  const setCompare = usePcUi((s) => s.setCompare)
  const picked = useComparePicked()

  if (picked.length === 0 || section === "comparar") return null

  const remove = (id: string) => setCompare(compare.filter((x) => x !== id))

  return (
    <Panel className="fixed bottom-4 left-1/2 z-[70] flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 animate-pc-slide-up flex-wrap items-center justify-center gap-x-3 gap-y-2 pcq-699:hidden pcq-999:pcig:bottom-1 pcq-999:pcig:right-1 pcq-999:pcig:left-auto pcq-999:pcig:w-[14.75rem] pcq-999:pcig:translate-x-0 pcq-999:pcig:flex-nowrap pcq-999:pcig:gap-x-2 pcq-999:pcig:py-1 pcq-999:pcig:pl-2.5 pcq-999:pcig:!rounded-pc-lg pcq-999:pcig:!bg-pc-panel-solid !rounded-pc-pill py-2 pl-4 pr-2 shadow-[0_18px_50px_-18px_rgb(0_0_0_/_.75)] motion-reduce:animate-none">
      <span className={`flex items-center gap-1.5 text-xs font-semibold pcq-999:pcig:hidden ${TONE_TEXT.info}`}>
        <Icon name="layers" size={14} />
        {t("compare.title")} {picked.length}
      </span>

      <div className="flex gap-1">
        {picked.map((m) => {
          const id = locId(m.loc)
          return (
            <div key={id} className="relative h-9 w-9 rounded-lg bg-white/5">
              <Sprite
                dex={m.pokemon.dex}
                form={m.pokemon.form}
                palette={m.pokemon.palette}
                className="h-full w-full"
              />
              {/* 24px, the smallest target the floor allows; the sprite stays visible under it. */}
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={t("compare.remove", { name: names.pokemonName(m.pokemon) })}
                onClick={() => remove(id)}
                className="absolute -right-2 -top-2 !h-6 !w-6 !rounded-pc-pill !border-pc-line-strong !bg-pc-panel-solid !text-pc-bad"
              >
                <Icon name="x" size={12} />
              </Button>
            </div>
          )
        })}
      </div>

      <Button variant="accent" disabled={picked.length < 2} onClick={() => go("comparar")}>
        {t("compare.open")}
      </Button>
      <Button variant="ghost" iconOnly aria-label={t("compare.clear")} onClick={() => setCompare([])}>
        <Icon name="x" size={16} />
      </Button>
    </Panel>
  )
}
