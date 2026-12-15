"use client"

import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { cn } from "@/lib/utils"
import { pctFormat, type BoxContents } from "../../_utils/album"
import { artKindOf, ItemArt } from "../../_components/ItemArt"
import type { ItemDialogTarget } from "../../_components/ItemDialog"
import { Icon } from "../../_components/ui"

export interface PaytableProps {
  contents: BoxContents
  onItem: (target: ItemDialogTarget) => void
}

/**
 * Tabla de premios: a cream card on the machine. One row per rarity with the chance of the
 * whole row, and under it every item with its own chance. Items the player already got are
 * marked; tapping one opens its dialog, and the link opens the Álbum on this box.
 */
export function Paytable({ contents, onItem }: PaytableProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const format = useFormatter()
  const pct = (v: number) => format.number(v / 100, pctFormat(v))

  return (
    <section
      aria-label={t("paytable.title")}
      className="rounded-xl border-[3px] border-[#0c0504] bg-ar-tile px-4 py-3 text-[#2a1512] shadow-[inset_0_0_0_2px_#c9b48a] arq-699:px-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 pb-1">
        <h3 className="font-ar-display text-[17px] font-normal text-[#8a160f]">{t("paytable.title")}</h3>
        <Link
          href={`/smartrotom/arcade/album?caja=${encodeURIComponent(contents.boxId)}`}
          className="inline-flex min-h-8 items-center font-ar text-[13.5px] font-bold text-[#8a160f] underline underline-offset-2 arq-699:min-h-11"
        >
          {t("paytable.seeAlbum", { count: contents.items.length })}
        </Link>
      </div>
      {contents.rows.map((row) => (
        <div
          key={row.level}
          className="ar-rar grid grid-cols-[96px_60px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-t border-ar-tile-line py-1.5 arq-699:grid-cols-[minmax(0,1fr)_auto]"
          data-r={row.level}
        >
          <span className="inline-flex min-h-7 items-center justify-center rounded-md bg-[color:var(--ar-rcd)] px-3 font-ar text-[13.5px] font-bold text-white arq-699:justify-self-start">
            {t(`rarity.${row.rarity}`)}
          </span>
          <b className="whitespace-nowrap text-right font-ar-mono text-[15px]">{pct(row.pct)}</b>
          <span className="flex flex-wrap gap-1.5 arq-699:col-span-2">
            {row.items.map((item) => {
              const name = getItemName(tRoot, item.id, item.type)
              const found = item.foundCount > 0
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`${name}, ${t("paytable.perBox", { pct: pct(item.pct) })}${found ? `, ${t("paytable.found")}` : ""}`}
                  onClick={() => onItem({ id: item.id, type: item.type ?? "item", data: item.data, rarity: item.rarity })}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1.5 rounded-full border-2 py-0.5 pl-1.5 pr-2.5 font-ar text-[13px] font-semibold text-[#2a1512] hover:bg-[#fff8e6] arq-699:min-h-11",
                    found ? "border-solid border-[#1f7a3a] bg-[#fff8e6]" : "border-dashed border-[#b9a37c]",
                  )}
                >
                  <span aria-hidden className={cn("inline-flex rounded bg-ar-screen p-0.5", !found && "opacity-60")}>
                    <ItemArt kind={artKindOf(item.type ?? "item")} itemId={item.data || item.id} size={22} />
                  </span>
                  {name}
                  <small className="font-ar-mono text-[11.5px] text-ar-tile-sub">{pct(item.pct)}</small>
                  {found && (
                    <span aria-hidden className="text-[#1f7a3a]">
                      <Icon.Check s={14} />
                    </span>
                  )}
                </button>
              )
            })}
          </span>
        </div>
      ))}
      <p className="border-t border-ar-tile-line pt-2 font-ar text-[13px] text-ar-tile-sub">{t("paytable.fine")}</p>
    </section>
  )
}
