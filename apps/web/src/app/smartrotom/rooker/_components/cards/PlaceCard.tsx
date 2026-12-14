"use client"

import { useTranslations } from "next-intl"
import { Icon, toast } from "../ui"
import { coordsText, dimensionKey, type RookerPlace } from "../../_utils/place"

/**
 * A Lugar attached to a trino: the name the player gave it (or «Lugar»), the dimension and the
 * block coordinates as the game writes them. «Copiar coordenadas» puts `x y z` on the clipboard.
 *
 * Everything comes from the stored fields, so the card reads the same for every reader, in the
 * game or out of it; the copy button works anywhere there is a clipboard. It stops the click
 * from reaching the trino around it, which would open the thread.
 */
export function PlaceCard({ place }: { place: RookerPlace }) {
  const t = useTranslations("rooker")
  const coords = coordsText(place)

  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(coords)
      toast(t("toast.coordsCopied"))
    } catch {
      toast(t("toast.coordsCopyFailed"), "error")
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-rk-card border border-rk-line bg-rk-card px-3.5 py-3">
      <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-rk-elevated text-rk-fg-muted">
        <Icon name="location" size={22} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-rk-display text-[0.6875rem] font-bold uppercase leading-tight tracking-[.08em] text-rk-fg-muted">
          {t("card.place.kicker")}
        </span>
        <span className="truncate font-rk-display text-[1.0625rem] font-extrabold leading-tight text-rk-fg">
          {place.name || t("card.place.unnamed")}
        </span>
        <span className="truncate text-[0.8125rem] text-rk-fg-muted">
          {t(`card.place.dimension.${dimensionKey(place.dimension)}`)} · <span className="tabular-nums">{coords}</span>
        </span>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={t("card.place.copyAria", { coords })}
        className="inline-flex h-9 flex-none items-center gap-1.5 rounded-rk px-3 text-[0.8125rem] font-bold text-rk-fg-muted transition-colors hover:bg-rk-elevated hover:text-rk-fg"
      >
        <Icon name="copy" size={16} />
        {t("card.place.copy")}
      </button>
    </div>
  )
}
