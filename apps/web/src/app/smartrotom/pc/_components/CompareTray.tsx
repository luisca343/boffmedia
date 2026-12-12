"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { useMons } from "../_hooks/queries"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { TONE_TEXT } from "../_utils/tones"
import { ComparePanel } from "./ComparePanel"
import { Button, Icon, Panel, Sprite } from "./ui"

/**
 * The floating comparison tray. The store holds `locId`s rather than content hashes:
 * two identical clones share a hash, and "compare this one" has to mean the one the
 * user clicked.
 */
export function CompareTray() {
  const t = useTranslations("pc")
  const names = usePcNames()
  const [open, setOpen] = useState(false)
  const compare = usePcUi((s) => s.compare)
  const setCompare = usePcUi((s) => s.setCompare)
  const { mons } = useMons()

  const picked = useMemo(() => {
    const byLoc = new Map<string, Mon>()
    for (const m of mons) byLoc.set(locId(m.loc), m)
    return compare
      .map((id) => byLoc.get(id))
      .filter((m): m is Mon => m !== undefined)
  }, [compare, mons])

  if (picked.length === 0) return null

  const remove = (id: string) => setCompare(compare.filter((x) => x !== id))

  return (
    <>
      <Panel className="fixed bottom-4 left-1/2 z-[70] flex -translate-x-1/2 animate-pc-slide-up items-center gap-3 !rounded-pc-pill py-2 pl-4 pr-2 shadow-[0_18px_50px_-18px_rgb(0_0_0_/_.75)] motion-reduce:animate-none">
        <span className={`flex items-center gap-1.5 text-xs font-semibold ${TONE_TEXT.info}`}>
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

        <Button variant="accent" disabled={picked.length < 2} onClick={() => setOpen(true)}>
          {t("common.apply")}
        </Button>
        <Button variant="ghost" iconOnly aria-label={t("compare.clear")} onClick={() => setCompare([])}>
          <Icon name="x" size={16} />
        </Button>
      </Panel>

      {open && picked.length >= 2 && <ComparePanel mons={picked} onClose={() => setOpen(false)} />}
    </>
  )
}
