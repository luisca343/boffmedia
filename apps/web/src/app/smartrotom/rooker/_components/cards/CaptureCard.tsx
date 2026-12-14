"use client"

import { useTranslations } from "next-intl"
import { usePokemonStore } from "@/stores/pokemonStore"
import { cn } from "@/lib/utils"
import { Icon, Sprite } from "../ui"
import { useFormat } from "../../_hooks/useFormat"
import type { RookerCapture } from "../../_types"

/**
 * A capture, attached to a trino.
 *
 * Every field on this card comes from a real `rotom_pokedex` row: the species, the
 * shiny palette, and when it was caught. That is *all* the registry stores.
 *
 * [deferred] No level, nature, capture location, ball type or IV meter: the Pokédex
 * registry has no such columns and the Pixelmon server does not expose them
 * per-capture. Inventing numbers that would look authoritative and be fiction is worse
 * than a shorter card, so it drops those rows entirely and leans on the sprite.
 * Registered in docs/smartrotom/deferred/README.md; if the game server ever exposes
 * them, they slot straight back into this grid.
 *
 * A shiny gets the full treatment — a sheen crawling across the art and the shiny mark —
 * because that IS the moment worth posting about, and the registry does know.
 */
export function CaptureCard({ data }: { data: RookerCapture }) {
  const t = useTranslations("rooker")
  const { fullTime } = useFormat()
  const species = usePokemonStore((s) => s.allPokemon.find((p) => p.dex === data.pokemonId))
  const name = species?.name ?? `#${String(data.pokemonId).padStart(3, "0")}`

  return (
    <div
      className={cn(
        "grid grid-cols-[8rem_minmax(0,1fr)] overflow-hidden rounded-rk-card border bg-rk-card rkq-phone:grid-cols-[6rem_minmax(0,1fr)]",
        data.shiny ? "border-rk-shiny/50" : "border-rk-line",
      )}
    >
      <div className="relative grid min-h-28 place-items-center overflow-hidden bg-rk-elevated">
        {data.shiny && (
          // The sheen. `background-size: 200%` gives rk-shimmer somewhere to travel — the
          // keyframe drives background-position, not transform.
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 animate-rk-shimmer bg-[length:200%_100%] opacity-50 motion-reduce:animate-none"
            style={{
              backgroundImage:
                "linear-gradient(110deg, transparent 30%, rgb(92 184 255 / .25) 45%, rgb(255 255 255 / .35) 50%, rgb(92 184 255 / .25) 55%, transparent 70%)",
            }}
          />
        )}
        <Sprite dex={data.pokemonId} form={data.formId} palette={data.paletteId} size={96} alt={name} className="relative" />
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-1.5 px-3.5 py-3">
        <span className="font-rk-display text-[0.6875rem] font-bold uppercase leading-tight tracking-[.08em] text-rk-fg-muted">
          {t("card.capture.kicker")}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-rk-display text-[1.1875rem] font-extrabold capitalize leading-tight text-rk-fg">
            {name.toLowerCase()}
          </span>
          {data.shiny && (
            <span className="inline-flex items-center gap-1 rounded-[0.4375rem] bg-rk-shiny/15 px-2 py-1 text-[0.75rem] font-bold leading-none text-rk-info-ink">
              <Icon name="sparkle" size={13} fill />
              {t("card.capture.shinyBadge")}
            </span>
          )}
        </div>
        {data.caughtAt && (
          <span className="text-[0.8125rem] text-rk-fg-muted">
            {t("card.capture.registeredOn", { date: fullTime(data.caughtAt) })}
          </span>
        )}
      </div>
    </div>
  )
}
