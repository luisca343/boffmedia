"use client"

import { useTranslations } from "next-intl"
import type { BidkeaEdition, BidkeaPiece } from "../_hooks/apiTypes"
import { editionAddBlock, padEditionNumber, type EditionBlock } from "../_utils/edition"
import { fmtMoney } from "../_utils/money"
import { BkIcon } from "./BkIcon"
import { FOCUS, MONO, PRICE } from "./classes"
import { EDITION_FLAG, useEditionTexts } from "./EditionCard"
import { pieceStillUrl } from "./Stage3D"

export interface PieceCardProps {
  piece: BidkeaPiece
  /** Its numbered run, if any: read once by the page (useEditionMap), not per card. */
  edition?: BidkeaEdition
  /** How many of it are in the cesta (0 = no tag). */
  inCesta: number
  /** The piece is open in the panel: the card is outlined. */
  selected: boolean
  onOpen: (slug: string) => void
  onAdd: (piece: BidkeaPiece) => void
  /** Guardados heart. Omitted (signed out, unlinked) the heart is not drawn: no fake control. */
  saved?: boolean
  onToggleSave?: (piece: BidkeaPiece) => void
  /** A saved piece taken off sale (Guardados): dimmed, «Ya no está a la venta», no open and no «+». */
  unavailable?: boolean
}

const HEART =
  `absolute right-1.5 top-1.5 z-[2] inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-bk-paper hover:bg-bk-board ` +
  `bkq-phone:h-10 bkq-phone:w-10 ${FOCUS}`

/**
 * One catalogue card: the pre-rendered still (never a live 3D canvas), the size in blocks, name,
 * one-line description, the red price and «+». The whole card is one «Abrir NAME, description»
 * hit target under the «+» and the heart, which act without opening (RF-03, RF-47). A numbered
 * piece carries the EDICIÓN flag; when the run cannot take it, the «+» gives way to the run's state
 * in a word («Agotada», «Sale el 19 dic», «Tuya, n.º 07», «Cerrada»), or to nothing while it is
 * already in the cesta, which the line under the price says (RF-59, RF-61).
 */
export function PieceCard({
  piece,
  edition,
  inCesta,
  selected,
  onOpen,
  onAdd,
  saved = false,
  onToggleSave,
  unavailable = false,
}: PieceCardProps) {
  const t = useTranslations("bidkea.catalogo.card")
  const text = useEditionTexts()
  const { w, h, d } = piece.size
  // Judged at render, which is enough: the panel re-judges on its own clock.
  const block = edition ? editionAddBlock(edition, Date.now(), inCesta > 0) : null
  const stateWord = (b: EditionBlock, run: BidkeaEdition): string | null => {
    switch (b) {
      case "soldOut":
        return t("state.soldOut")
      case "closed":
        return t("state.closed")
      case "upcoming":
        return text.opensShort(run)
      case "owned":
        return run.mine ? t("state.mine", { number: padEditionNumber(run.mine.number, run.tirada) }) : t("state.soldOut")
      case "inCesta":
        return null
    }
  }
  return (
    <article
      className={`relative flex min-w-0 flex-col border bg-bk-paper ${unavailable ? "" : "hover:border-bk-ink hover:shadow-[4px_4px_0_var(--bk-line)]"} ${
        selected ? "border-bk-ink shadow-[inset_0_0_0_2px_var(--bk-ink)] hover:shadow-[inset_0_0_0_2px_var(--bk-ink)]" : "border-bk-line"
      }`}
    >
      {unavailable ? null : (
        <button
          type="button"
          className={`absolute inset-0 z-[1] h-full w-full ${FOCUS}`}
          onClick={() => onOpen(piece.slug)}
          aria-label={t("open", { name: piece.name, description: piece.description })}
          aria-current={selected ? "true" : undefined}
        />
      )}
      <div className={`relative aspect-[4/3] w-full flex-none overflow-hidden bg-bk-bg ${unavailable ? "opacity-45" : ""}`}>
        <span className={`${MONO} pointer-events-none absolute left-2 top-1.5 z-[1] whitespace-nowrap`}>{t("dims", { w, h, d })}</span>
        {edition ? <span className={`${EDITION_FLAG} pointer-events-none absolute left-2 top-[30px] z-[1]`}>{t("edition")}</span> : null}
        <img src={pieceStillUrl(piece.slug)} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain" />
      </div>
      {onToggleSave ? (
        <button
          type="button"
          className={HEART}
          aria-pressed={saved}
          aria-label={saved ? t("unsave", { name: piece.name }) : t("save", { name: piece.name })}
          onClick={() => onToggleSave(piece)}
        >
          <BkIcon name="heart" className={saved ? "!fill-bk-red !stroke-bk-red" : ""} />
        </button>
      ) : null}
      <div className="flex flex-col gap-px py-2.5 pl-3 pr-2.5 bkq-short:py-2">
        <b className={`truncate text-[15px] font-extrabold tracking-[.01em] ${unavailable ? "text-bk-dim" : ""}`}>{piece.name}</b>
        <span className="truncate text-[13px] text-bk-dim">{piece.description}</span>
        <div className="mt-2 flex min-h-8 items-center gap-2 bkq-phone:min-h-10">
          {unavailable ? (
            <span className="text-[13px] font-bold text-bk-redink">{t("unavailable")}</span>
          ) : (
            <>
              <span className={PRICE}>{fmtMoney(piece.price)}</span>
              <span className="flex-1" />
              {block && edition ? (
                <span className="min-w-0 text-right text-xs font-bold leading-tight text-bk-dim [text-wrap:balance]">{stateWord(block, edition)}</span>
              ) : (
                <button
                  type="button"
                  className={`relative z-[2] inline-flex h-8 w-8 flex-none items-center justify-center rounded-[3px] border-2 border-bk-ink hover:bg-bk-ink hover:text-bk-paper bkq-phone:h-10 bkq-phone:w-10 ${FOCUS}`}
                  onClick={() => onAdd(piece)}
                  aria-label={t("add", { name: piece.name })}
                >
                  <BkIcon name="plus" />
                </button>
              )}
            </>
          )}
        </div>
        {inCesta > 0 && !unavailable ? (
          <span className="mt-1.5 flex items-center gap-1 text-xs font-bold text-bk-ok">
            <BkIcon name="check" className="!h-3.5 !w-3.5" />
            {t("inCesta", { count: inCesta })}
          </span>
        ) : null}
      </div>
    </article>
  )
}
