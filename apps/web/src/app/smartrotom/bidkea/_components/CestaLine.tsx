"use client"

import { useTranslations } from "next-intl"
import type { BidkeaPiece } from "../_hooks/apiTypes"
import { fmtMoney } from "../_utils/money"
import { LINK } from "./classes"
import { QtyStepper } from "./QtyStepper"
import { pieceStillUrl } from "./Stage3D"

export interface CestaLineProps {
  piece: BidkeaPiece
  qty: number
  /** The server said it is no longer on sale (RF-26): marked, «Quitar» stays. */
  withdrawn: boolean
  /** «Pagando»: the lines cannot change while the call runs (RF-24). */
  frozen: boolean
  onQty: (qty: number) => void
  onRemove: () => void
}

/** One cesta line: still, name, «price la unidad», the quantity, «Quitar» and the line total (RF-19). */
export function CestaLine({ piece, qty, withdrawn, frozen, onQty, onRemove }: CestaLineProps) {
  const t = useTranslations("bidkea.cesta.line")
  return (
    <li className={`flex items-center gap-2.5 border-b border-bk-line px-2.5 py-2 ${withdrawn ? "bg-bk-board" : ""}`}>
      <div className={`h-14 w-14 flex-none overflow-hidden border border-bk-line bg-bk-bg ${withdrawn ? "opacity-50" : ""}`}>
        <img src={pieceStillUrl(piece.slug)} alt="" draggable={false} className="h-full w-full object-contain" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <b className="font-extrabold">{piece.name}</b>
        {withdrawn ? (
          <span className="text-[13px] font-semibold text-bk-redink">{t("gone")}</span>
        ) : (
          <span className="text-[13px] text-bk-dim">
            {piece.description} · {t("unit", { price: fmtMoney(piece.price) })}
          </span>
        )}
        <div className="mt-1 flex items-center gap-2">
          {withdrawn ? null : <QtyStepper small value={qty} onChange={onQty} name={piece.name} disabled={frozen} />}
          <button type="button" className={`${LINK} text-xs disabled:opacity-45`} onClick={onRemove} disabled={frozen}>
            {t("remove")}
          </button>
        </div>
      </div>
      <b className={`whitespace-nowrap font-extrabold ${withdrawn ? "text-bk-dim line-through" : ""}`}>{fmtMoney(piece.price * qty)}</b>
    </li>
  )
}
