"use client"

import { useFormatter, useTranslations } from "next-intl"
import type { BidkeaEdition, BidkeaPiece } from "../_hooks/apiTypes"
import { editionLeft, editionPctGone, editionState, padEditionNumber, timeLeftText } from "../_utils/edition"
import { fmtMoney } from "../_utils/money"
import { BTN_PRI, FOCUS, MONO, PRICE } from "./classes"
import { pieceStillUrl } from "./Stage3D"

/** The rotated stamp (bk.css `.bk-stamp`): ok for «Tu pieza», dim for «Agotada». */
export const STAMP = "self-start -rotate-3 border-2 border-current px-2 py-0.5 text-xs font-extrabold uppercase tracking-[.06em]"

/** The flat ink flag on a catalogue card (bk.css `.bk-flag`). */
export const EDITION_FLAG = "bg-bk-ink px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[.02em] text-bk-paper"

/** The stock bar: the share already gone, in ink on the board colour. */
export function EditionBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="relative h-2 flex-none bg-bk-board">
      <i className="absolute inset-y-0 left-0 bg-bk-ink" style={{ width: `${pct}%` }} />
    </div>
  )
}

/**
 * The texts every edition surface shares (card, panel), from server timestamps in the player's
 * locale: the time left, the opening date, the day it sold out, closed or was bought (RF-64).
 */
export function useEditionTexts() {
  const t = useTranslations("bidkea.ediciones")
  const format = useFormatter()
  const day = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "long" })
  return {
    serie: (edition: BidkeaEdition) => t("serie", { serie: edition.serie, tirada: edition.tirada }),
    left: (edition: BidkeaEdition) => t("left", { left: editionLeft(edition), tirada: edition.tirada }),
    endsIn: (edition: BidkeaEdition, now: number) => {
      const left = timeLeftText(edition.endsAt, now)
      return left ? t(`endsIn.${left.key}`, left.values) : ""
    },
    /** «14 de 50 · 2 d 6 h»: the panel's one-line stock at in-game height. */
    leftShort: (edition: BidkeaEdition, now: number) => {
      const stock = t("leftShort", { left: editionLeft(edition), tirada: edition.tirada })
      const left = timeLeftText(edition.endsAt, now)
      return left ? `${stock} · ${t(`endsInShort.${left.key}`, left.values)}` : stock
    },
    /** «Sale el 19 dic»: a card's short opening date. */
    opensShort: (edition: BidkeaEdition) =>
      t("opensShort", { date: format.dateTime(new Date(edition.startsAt), { day: "numeric", month: "short" }) }),
    startsOn: (edition: BidkeaEdition) => {
      const opens = new Date(edition.startsAt)
      // Weekday and date apart: one combined format puts a comma between them («sábado, 19»).
      return t("startsOn", {
        date: `${format.dateTime(opens, { weekday: "long" })} ${format.dateTime(opens, { day: "numeric", month: "long" })}`,
        time: format.dateTime(opens, { hour: "2-digit", minute: "2-digit" }),
      })
    },
    numbered: (edition: BidkeaEdition) => t("numbered", { tirada: edition.tirada }),
    soldOutOn: (edition: BidkeaEdition) => (edition.soldOutAt ? t("soldOutOn", { date: day(edition.soldOutAt) }) : ""),
    closedOn: (edition: BidkeaEdition) => t("closedOn", { date: day(edition.endsAt) }),
    mine: (edition: BidkeaEdition) =>
      edition.mine ? t("mine", { number: padEditionNumber(edition.mine.number, edition.tirada), tirada: edition.tirada }) : "",
    bought: (edition: BidkeaEdition) =>
      edition.mine?.boughtAt ? t("boughtOn", { date: day(edition.mine.boughtAt) }) : t("paying"),
  }
}

export interface EditionCardProps {
  piece: BidkeaPiece
  edition: BidkeaEdition
  /** The coarse clock the state and the time left read. */
  now: number
  inCesta: boolean
  /** The piece is open in the panel: the card is outlined. */
  selected: boolean
  onOpen: (slug: string) => void
  onAdd: (piece: BidkeaPiece) => void
}

/**
 * One numbered run: the still, «SERIE · TIRADA DE N», name, description and its state. EN VENTA
 * shows the bar, «Quedan Q de N · Termina en …», the price and «Añadir a la cesta» («En la cesta»
 * once added); PRONTO the opening date and the run size (no «Avísame», RF-67 is out); AGOTADA a
 * full bar and the day it sold out; a run that closed with units left reads «Cerrada el …»; TUYA
 * the player's number. The EDICIÓN flag leads the serie line, as on the catalogue cards (RF-59). The
 * card is one «Abrir» hit target under the add button (RF-59, RF-65).
 */
export function EditionCard({ piece, edition, now, inCesta, selected, onOpen, onAdd }: EditionCardProps) {
  const t = useTranslations("bidkea.ediciones")
  const tCard = useTranslations("bidkea.catalogo.card")
  const text = useEditionTexts()
  const state = editionState(edition, now)
  const off = state === "soldOut" || state === "closed"
  const pct = editionPctGone(edition)
  const endsIn = text.endsIn(edition, now)

  return (
    <article
      className={`relative flex min-w-0 border bg-bk-paper hover:border-bk-ink bkq-phone:flex-col ${
        selected ? "border-bk-ink shadow-[inset_0_0_0_2px_var(--bk-ink)]" : "border-bk-line"
      }`}
    >
      <button
        type="button"
        className={`absolute inset-0 z-[1] h-full w-full ${FOCUS}`}
        onClick={() => onOpen(piece.slug)}
        aria-label={t("open", { name: piece.name, description: piece.description })}
        aria-current={selected ? "true" : undefined}
      />
      <div
        className={`relative min-h-[190px] w-[38%] flex-none overflow-hidden bg-bk-bg bkq-short:min-h-[150px] bkq-phone:min-h-[160px] bkq-phone:w-full ${
          off ? "opacity-45" : ""
        }`}
      >
        <img src={pieceStillUrl(piece.slug)} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-3.5 py-3 bkq-short:gap-1 bkq-short:px-3 bkq-short:py-2">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={EDITION_FLAG}>{tCard("edition")}</span>
          <span className={`${MONO} uppercase`}>{text.serie(edition)}</span>
        </span>
        <h2 className="font-bk text-xl font-extrabold leading-[1.1] bkq-short:text-lg">{piece.name}</h2>
        <span className="text-bk-dim">{piece.description}</span>

        {state === "onSale" ? (
          <>
            <EditionBar pct={pct} label={text.left(edition)} />
            <span>
              <b className="font-extrabold">{text.left(edition)}</b>
              {endsIn ? ` · ${endsIn}` : null}
            </span>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
              <span className={PRICE}>{fmtMoney(piece.price)}</span>
              <span className="flex-1" />
              <button type="button" className={`${BTN_PRI} relative z-[2]`} onClick={() => onAdd(piece)} disabled={inCesta}>
                {inCesta ? t("inCesta") : t("add")}
              </button>
            </div>
          </>
        ) : null}

        {state === "upcoming" ? (
          <>
            <span>
              <b className="font-extrabold">{text.startsOn(edition)}</b> · {text.numbered(edition)}
            </span>
            <div className="mt-auto flex items-center pt-1">
              <span className={PRICE}>{fmtMoney(piece.price)}</span>
            </div>
          </>
        ) : null}

        {state === "soldOut" ? (
          <>
            <EditionBar pct={100} label={t("soldOut")} />
            <span className={`${STAMP} text-bk-dim`}>{t("soldOut")}</span>
            {edition.soldOutAt ? <span className="mt-auto text-bk-dim">{text.soldOutOn(edition)}</span> : null}
          </>
        ) : null}

        {state === "closed" ? (
          <>
            <EditionBar pct={pct} label={text.left(edition)} />
            <span className="mt-auto text-bk-dim">{text.closedOn(edition)}</span>
          </>
        ) : null}

        {state === "mine" ? (
          <>
            <span className={`${STAMP} text-bk-ok`}>{text.mine(edition)}</span>
            <span className="mt-auto text-bk-dim">{text.bought(edition)}</span>
          </>
        ) : null}
      </div>
    </article>
  )
}
