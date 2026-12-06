import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Icon, RegionTag } from "./ui"
import { formatMoney, formatNum } from "../_utils/format"
import { compassKey } from "../_utils/geo"
import type { EnrichedStop } from "../_types"

/**
 * One destination in the list: where it is, how far, which way, and what it costs. The
 * fare turns red when the player cannot afford it — but it also keeps its `−` and the
 * row stays selectable, so the colour is never the only signal.
 */
export function StopRow({
  stop,
  selected,
  affordable,
  favorite,
  onSelect,
  onToggleFavorite,
}: {
  stop: EnrichedStop
  selected: boolean
  affordable: boolean
  favorite: boolean
  onSelect: (stop: EnrichedStop) => void
  onToggleFavorite: (id: string) => void
}) {
  const t = useTranslations("taxi")
  return (
    <div
      className={cn(
        "relative flex w-full items-center gap-3 rounded-tx-md p-3 text-left",
        "border border-solid transition-[border-color,background-color,transform] duration-150 ease-tx",
        "has-[[data-row-main]:focus-visible]:outline has-[[data-row-main]:focus-visible]:outline-2 has-[[data-row-main]:focus-visible]:outline-offset-2 has-[[data-row-main]:focus-visible]:outline-[rgb(var(--tx-focus))]",
        selected
          ? "border-tx-accent bg-tx-accent-soft"
          : "border-tx-line bg-tx-surface hover:-translate-y-px hover:border-tx-line-2 hover:bg-tx-surface-2",
      )}
    >
      <button
        type="button"
        data-row-main=""
        aria-pressed={selected}
        onClick={() => onSelect(stop)}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-tx-md text-left focus-visible:outline-none after:absolute after:inset-0 after:rounded-tx-md after:content-['']"
      >
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
            selected
              ? "bg-tx-accent text-tx-on-accent"
              : "bg-[linear-gradient(140deg,rgb(var(--tx-blue-500)),rgb(var(--tx-blue-700)))] text-white",
          )}
        >
          <Icon name="pin" size={17} stroke={2.4} />
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-[0.3125rem]">
          <span className="flex items-center gap-2">
            <span className="truncate text-[0.90625rem] font-bold text-tx-txt">{stop.id}</span>
            {stop.region && <RegionTag>{stop.region}</RegionTag>}
          </span>
          <span className="flex items-center gap-[0.6875rem] text-xs text-tx-txt-2">
            <span className="inline-flex items-center gap-1">
              <Icon name="walking" size={13} stroke={2} />
              <span className="font-tx-mono">{formatNum(stop.dist)}</span> b
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon
                name="nav"
                size={12}
                stroke={2.2}
                className="text-tx-accent"
                style={{ transform: `rotate(${stop.bearing}deg)` }}
              />
              {t(`compass.${compassKey(stop.bearing)}`)}
            </span>
          </span>
        </span>
      </button>

      <span className="flex shrink-0 flex-col items-end gap-[0.1875rem]">
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          onClick={() => onToggleFavorite(stop.id)}
          aria-label={
            favorite
              ? t("stopRow.removeFromFavorites", { name: stop.id })
              : t("stopRow.addToFavorites", { name: stop.id })
          }
          aria-pressed={favorite}
          className={cn("relative z-10 -mr-1 -mt-1.5 h-8 w-8 border-transparent bg-transparent", favorite ? "text-tx-accent" : "text-tx-txt-3 hover:text-tx-accent")}
        >
          <Icon name="star" size={16} stroke={2.2} style={{ fill: favorite ? "currentColor" : "none" }} />
        </Button>
        <span
          className={cn(
            "font-tx-mono text-[0.90625rem] font-extrabold",
            affordable ? "text-tx-money" : "text-tx-no",
          )}
        >
          {formatMoney(stop.price)}
        </span>
      </span>
    </div>
  )
}
