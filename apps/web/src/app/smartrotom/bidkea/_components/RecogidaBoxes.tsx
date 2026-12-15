"use client"

import { useMemo, type ReactNode } from "react"
import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import type { BidkeaPickupLine, BidkeaPiece, BidkeaSentGift } from "../_hooks/apiTypes"
import { padEditionNumber } from "../_utils/edition"
import { BkIcon } from "./BkIcon"
import { BkEmpty } from "./CatalogueStates"
import { BTN, MONO } from "./classes"
import { pieceStillUrl } from "./Stage3D"
import { BIDKEA_BASE } from "./TopBar"

export interface RecogidaBoxesProps {
  pending: BidkeaPickupLine[]
  delivered: BidkeaPickupLine[]
  /** Gifts the player sent, with whether each was collected (RF-74). */
  sent: BidkeaSentGift[]
  /** For each line's description; a piece no longer in the catalogue just shows its name. */
  pieces: readonly BidkeaPiece[] | undefined
  /** «Recoger todo» and its spinner (RecogidaActions). */
  action: ReactNode
  /** The messages above the list: in-browser, old jar, failure, delivered (RecogidaActions). */
  messages: ReactNode
}

const BOX = "border border-bk-line bg-bk-paper"

/** The mod's «Paquete» is a chest of 27 slots (ChestCreationHelper.CHEST_SLOTS). */
const PACKAGE_SLOTS = 27
/** Slots one unit takes: an Armourer's Workshop skin carrier stacks to 1 (owner, 2026-12-15). */
const UNITS_PER_SLOT = 1
/**
 * The most pieces one «Recoger» hands over (the API Caja's SKIN_UNITS_PER_CLAIM, ten «Paquete»
 * chests): past it the rest stays waiting for the next press (review W-D1).
 */
const UNITS_PER_CLAIM = 270

/** How many «Paquete» chests the waiting pieces arrive in (RF-37). */
function packagesFor(lines: readonly BidkeaPickupLine[]): number {
  const slots = lines.reduce((sum, line) => sum + Math.ceil(line.qty / UNITS_PER_SLOT), 0)
  return Math.max(1, Math.ceil(slots / PACKAGE_SLOTS))
}
const BOX_H = "flex flex-wrap items-center gap-2 border-b-2 border-bk-ink py-2 pl-3 pr-2.5"

interface OrderBox {
  code: string
  paidAt: string | null
  /** A gift to the player: who sent it and their note. */
  fromName: string | null
  note: string | null
  lines: BidkeaPickupLine[]
}

/** Waiting lines grouped by order, newest order first. */
function groupByOrder(lines: readonly BidkeaPickupLine[]): OrderBox[] {
  const boxes = new Map<string, OrderBox>()
  for (const line of lines) {
    const box = boxes.get(line.orderCode) ?? {
      code: line.orderCode,
      paidAt: line.paidAt,
      fromName: line.fromName,
      note: line.note,
      lines: [],
    }
    box.lines.push(line)
    boxes.set(line.orderCode, box)
  }
  return [...boxes.values()].sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""))
}

/**
 * Recogida: the headline with the pieces waiting and «Recoger todo», one box per paid order (newest
 * first), and «Entregadas» beside it, the last 20 with their date. A full inventory is no state:
 * the pieces arrive in «Paquete» chests, at the player's feet when full (owner Q1); the headline says
 * how many (RF-30, RF-31, RF-32, RF-37). The box and list headings already say «waiting» and
 * «delivered», so the rows do not repeat it. A numbered piece shows «n.º 07 de 40» instead of its quantity (RF-63).
 * A gift waits in its own box, «Regalo de NAME» with the note in quotes, and is collected with the
 * rest (RF-73); «Regalos que has enviado» says whether each gift sent was collected (RF-74).
 */
export function RecogidaBoxes({ pending, delivered, sent, pieces, action, messages }: RecogidaBoxesProps) {
  const t = useTranslations("bidkea.recogida")
  const format = useFormatter()
  const boxes = useMemo(() => groupByOrder(pending), [pending])
  const describe = useMemo(() => new Map((pieces ?? []).map((piece) => [piece.slug, piece.description])), [pieces])
  const waiting = pending.reduce((sum, line) => sum + line.qty, 0)
  const packages = useMemo(() => packagesFor(pending), [pending])
  const numberOf = (line: BidkeaPickupLine) =>
    line.editionNumber && line.tirada ? t("number", { number: padEditionNumber(line.editionNumber, line.tirada), tirada: line.tirada }) : null
  const when = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""

  return (
    <div className="flex flex-wrap items-start gap-4 bkq-short:gap-3">
      <div className="flex min-w-0 flex-[3_1_380px] flex-col gap-3">
        {messages}
        {waiting > 0 ? (
          <>
            <div className="flex flex-wrap items-center gap-3.5 border-2 border-bk-ink bg-bk-paper p-3.5 bkq-short:p-2.5">
              <div className="flex flex-[1_1_220px] flex-col gap-0.5">
                <b className="text-lg font-extrabold">{t("waiting", { count: waiting })}</b>
                <span className="text-bk-dim">{t("packages", { count: packages })}</span>
                {waiting > UNITS_PER_CLAIM ? <span className="text-bk-dim">{t("batches", { size: UNITS_PER_CLAIM })}</span> : null}
              </div>
              {action}
            </div>
            {boxes.map((box) => {
              const title = box.fromName ? t("giftFrom", { name: box.fromName }) : t("order", { code: box.code })
              return (
                <section key={box.code} className={BOX} aria-label={title}>
                  <div className={BOX_H}>
                    {box.fromName ? <BkIcon name="gift" className="!h-[18px] !w-[18px]" /> : null}
                    <b className="font-extrabold">{title}</b>
                    <span className={MONO}>{when(box.paidAt)}</span>
                  </div>
                  {box.note ? (
                    <p className="border-b border-bk-line px-3 py-2 text-[13px]">«{box.note}»</p>
                  ) : null}
                  <ul>
                    {box.lines.map((line) => (
                      <li key={`${line.slug}-${line.qty}`} className="flex items-center gap-2.5 border-b border-bk-line px-2.5 py-2 last:border-b-0">
                        <div className="h-14 w-14 flex-none overflow-hidden border border-bk-line bg-bk-bg">
                          <img src={pieceStillUrl(line.slug)} alt="" draggable={false} className="h-full w-full object-contain" />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <b className="font-extrabold">{line.name}</b>
                          {describe.get(line.slug) ? <span className="text-[13px] text-bk-dim">{describe.get(line.slug)}</span> : null}
                        </div>
                        <span className={MONO}>{numberOf(line) ?? t("qty", { count: line.qty })}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </>
        ) : (
          <BkEmpty
            title={t("empty.title")}
            body={t("empty.body")}
            action={
              <Link href={BIDKEA_BASE} className={BTN}>
                {t("empty.cta")}
              </Link>
            }
          />
        )}
      </div>

      <div className="flex min-w-0 flex-[2_1_280px] flex-col gap-3 bkq-short:gap-2">
        <section className={BOX} aria-label={t("delivered.title")}>
          <div className={BOX_H}>
            <b className="font-extrabold">{t("delivered.title")}</b>
          </div>
          {delivered.length === 0 ? (
            <p className="px-3 py-2.5 text-[13px] text-bk-dim">{t("delivered.none")}</p>
          ) : (
            <ul>
              {delivered.map((line, index) => (
                <li key={`${line.orderCode}-${line.slug}-${index}`} className="flex items-center gap-2.5 border-b border-bk-line px-2.5 py-2 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <b className="font-extrabold">
                      {line.name} {numberOf(line) ? null : <span className={MONO}>{t("qty", { count: line.qty })}</span>}
                    </b>
                    {line.deliveredAt ? (
                      <span className="text-[13px] text-bk-dim">
                        {t("delivered.on", { date: format.dateTime(new Date(line.deliveredAt), { day: "numeric", month: "long" }) })}
                        {numberOf(line) ? ` · ${numberOf(line)}` : null}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={BOX} aria-label={t("sent.title")}>
          <div className={BOX_H}>
            <b className="font-extrabold">{t("sent.title")}</b>
          </div>
          {sent.length === 0 ? (
            <p className="px-3 py-2.5 text-[13px] text-bk-dim">{t("sent.none")}</p>
          ) : (
            <ul>
              {sent.map((gift) => (
                <li key={gift.orderCode} className="flex items-center gap-2.5 border-b border-bk-line px-2.5 py-2 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <b className="font-extrabold">{gift.name}</b>
                    <span className="text-[13px] text-bk-dim">{gift.toName ? t("sent.to", { name: gift.toName }) : t("sent.toUnknown")}</span>
                  </div>
                  {gift.deliveredAt ? (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold text-bk-ok">
                      <BkIcon name="check" className="!h-3.5 !w-3.5" />
                      {t("sent.collected")}
                    </span>
                  ) : (
                    <span className="whitespace-nowrap text-xs font-bold text-bk-warn">{t("sent.waiting")}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
