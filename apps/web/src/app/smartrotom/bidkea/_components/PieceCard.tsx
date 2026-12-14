"use client"

import { useTranslations } from "next-intl"
import type { BidkeaPiece } from "../_hooks/apiTypes"
import { fmtMoney } from "../_utils/money"
import { BkIcon } from "./BkIcon"
import { FOCUS, MONO, PRICE } from "./classes"
import { pieceStillUrl } from "./Stage3D"

export interface PieceCardProps {
  piece: BidkeaPiece
  /** How many of it are in the cesta (0 = no tag). */
  inCesta: number
  /** The piece is open in the panel: the card is outlined. */
  selected: boolean
  onOpen: (slug: string) => void
  onAdd: (piece: BidkeaPiece) => void
}

/**
 * One catalogue card: the pre-rendered still (never a live 3D canvas), the size in blocks, name,
 * one-line description, the red price and «+». The whole card is one «Abrir NAME, description»
 * hit target under the «+», which adds one without opening (RF-03).
 */
export function PieceCard({ piece, inCesta, selected, onOpen, onAdd }: PieceCardProps) {
  const t = useTranslations("bidkea.catalogo.card")
  const { w, h, d } = piece.size
  return (
    <article
      className={`relative flex min-w-0 flex-col border bg-bk-paper hover:border-bk-ink hover:shadow-[4px_4px_0_var(--bk-line)] ${
        selected ? "border-bk-ink shadow-[inset_0_0_0_2px_var(--bk-ink)] hover:shadow-[inset_0_0_0_2px_var(--bk-ink)]" : "border-bk-line"
      }`}
    >
      <button
        type="button"
        className={`absolute inset-0 z-[1] h-full w-full ${FOCUS}`}
        onClick={() => onOpen(piece.slug)}
        aria-label={t("open", { name: piece.name, description: piece.description })}
        aria-current={selected ? "true" : undefined}
      />
      <div className="relative aspect-[4/3] w-full flex-none overflow-hidden bg-bk-bg">
        <span className={`${MONO} pointer-events-none absolute left-2 top-1.5 z-[1] whitespace-nowrap`}>{t("dims", { w, h, d })}</span>
        <img src={pieceStillUrl(piece.slug)} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain" />
      </div>
      <div className="flex flex-col gap-px py-2.5 pl-3 pr-2.5 bkq-short:py-2">
        <b className="truncate text-[15px] font-extrabold tracking-[.01em]">{piece.name}</b>
        <span className="truncate text-[13px] text-bk-dim">{piece.description}</span>
        <div className="mt-2 flex items-center gap-2">
          <span className={PRICE}>{fmtMoney(piece.price)}</span>
          <span className="flex-1" />
          <button
            type="button"
            className={`relative z-[2] inline-flex h-8 w-8 flex-none items-center justify-center rounded-[3px] border-2 border-bk-ink hover:bg-bk-ink hover:text-bk-paper bkq-phone:h-10 bkq-phone:w-10 ${FOCUS}`}
            onClick={() => onAdd(piece)}
            aria-label={t("add", { name: piece.name })}
          >
            <BkIcon name="plus" />
          </button>
        </div>
        {inCesta > 0 ? (
          <span className="mt-1.5 flex items-center gap-1 text-xs font-bold text-bk-ok">
            <BkIcon name="check" className="!h-3.5 !w-3.5" />
            {t("inCesta", { count: inCesta })}
          </span>
        ) : null}
      </div>
    </article>
  )
}
