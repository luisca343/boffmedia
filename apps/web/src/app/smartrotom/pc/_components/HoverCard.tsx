"use client"

import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { usePokemonStore } from "@/stores/pokemonStore"
import type { Mon } from "../_types/pc.types"
import { isShiny, ivPct, typesOf } from "../_utils/derive"
import { pcViewport, toPcCoords } from "../_utils/pcCoords"
import { TONE_TEXT } from "../_utils/tones"
import { Icon, Sprite, TypeBadge } from "./ui"

const WIDTH = 220

export interface HoverCardProps {
  mon: Mon
  /** The hovered slot's box, measured at hover time — the card is fixed-positioned. */
  rect: DOMRect
}

/** The peek. Everything here is already on screen or one click away; nothing is fetched. */
export function HoverCard({ mon, rect }: HoverCardProps) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)
  const p = mon.pokemon

  // Fixed children are placed in the PC's own (unzoomed) space, not the viewport's.
  const { w: vw, h: vh } = pcViewport()
  const tl = toPcCoords(rect.left, rect.top)
  const br = toPcCoords(rect.right, rect.bottom)

  // Flip to the slot's left when there is no room on its right.
  const flip = br.x + 12 > vw - 240
  const left = flip ? tl.x - (WIDTH + 12) : br.x + 12
  const top = Math.min(Math.max(12, (tl.y + br.y) / 2 - 70), vh - 180)

  const types = typesOf(p, speciesByDex)
  const iv = ivPct(p)

  return (
    <div
      role="tooltip"
      style={{ top, left, width: WIDTH }}
      className="pointer-events-none fixed z-[9998] animate-pc-pop rounded-xl border border-pc-line-strong bg-pc-panel-solid px-3 py-2.5 font-pc text-pc-fg shadow-[0_24px_60px_-20px_rgb(0_0_0_/_.8)] motion-reduce:animate-none"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-[3.25rem] w-[3.25rem] flex-none items-center justify-center rounded-[10px] bg-white/[.04]">
          <Sprite dex={p.dex} form={p.form} palette={p.palette} className="h-[2.875rem] w-[2.875rem]" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[0.84375rem] font-bold">{names.pokemonName(p)}</span>
            {isShiny(p) && (
              <span className={`flex-none ${TONE_TEXT.warn}`}>
                <Icon name="sparkles" size={12} fill="currentColor" />
                <span className="sr-only">{t("slot.shiny")}</span>
              </span>
            )}
          </div>
          <div className="font-pc-mono text-[0.6875rem] text-pc-fg-subtle">
            #{String(p.dex).padStart(3, "0")} · Nv {p.level}
          </div>
        </div>
      </div>

      {types.length > 0 && (
        <div className="mt-2 flex gap-1.5">
          {types.map((t) => (
            <TypeBadge key={t} type={t} size="sm" />
          ))}
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.71875rem] text-pc-fg-muted">
        <span>
          {t("detail.nature")}: <b className="text-pc-fg">{names.nature(p.nature) || "—"}</b>
        </span>
        <span>
          {t("detail.stats")}: <b className={iv > 80 ? "text-pc-green" : "text-pc-fg"}>{iv}%</b>
        </span>
        <span className="w-full truncate">
          {t("filters.ability")}: <b className="text-pc-fg">{names.ability(p.ability) || "—"}</b>
        </span>
      </div>

      <div className="mt-2 font-pc-mono text-[0.6875rem] text-pc-fg-subtle">
        {t("team.dragHint")}
      </div>
    </div>
  )
}
