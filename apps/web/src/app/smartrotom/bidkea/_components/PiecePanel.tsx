"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "@/components/smartrotom/behavior/toast"
import type { BidkeaPiece } from "../_hooks/apiTypes"
import { useAmbientes, useBuyReason, useEditionMap, useGuardados } from "../_hooks/queries"
import { useCesta } from "../_hooks/useCesta"
import { ambienteOf } from "../_utils/ambientes"
import { editionAddBlock, editionPctGone, editionState, padEditionNumber, useCoarseNow } from "../_utils/edition"
import { fmtMoney } from "../_utils/money"
import { BkIcon } from "./BkIcon"
import { BTN_PRI, GHOST, IB, LG, LINK, MONO } from "./classes"
import { EditionBar, useEditionTexts } from "./EditionCard"
import { Medidas } from "./Medidas"
import { QtyStepper } from "./QtyStepper"
import { RegalarDialog } from "./RegalarDialog"
import { Stage3D, pieceStillUrl, useStageController } from "./Stage3D"
import { BIDKEA_BASE } from "./TopBar"
import { VerEnGrande } from "./VerEnGrande"

export interface PiecePanelProps {
  piece: BidkeaPiece
  onClose: () => void
}

const STAGE_H = "h-[250px] bkq-narrow:h-[300px] bkq-phone:h-[260px] bkq-short:h-[120px]"

/**
 * The open piece, beside the grid: a 400 px column (350 mid, 320 at in-game height) and full screen
 * with «Volver» under 760. The live stage, name, price, Medidas, then a sticky footer with the
 * quantity and «Añadir a la cesta · total». Mount it keyed by slug, so opening another piece
 * unmounts this stage (and its WebGL context) before the next one mounts. Esc, ×, «Volver» and
 * browser Back close it (RF-11). «Guardar» shows for a linked player only, «Está en el ambiente»
 * only when the piece stands in one and that ambiente is not the page behind (RF-47, RF-57).
 * A numbered piece shows its run (serie, «una por jugador», the bar and its state line) and has no
 * quantity; when it cannot be added the footer says why (RF-60). «Regalar» opens the gift dialog for a
 * regular piece (editions are not giftable); while buying is blocked it is disabled and the footer's
 * reason line already says why (RF-68).
 */
export function PiecePanel({ piece, onClose }: PiecePanelProps) {
  const t = useTranslations("bidkea.pieza")
  const tReasons = useTranslations("bidkea.buy.reasons")
  const text = useEditionTexts()
  const edition = useEditionMap().get(piece.slug)
  const now = useCoarseNow()
  const cesta = useCesta()
  const reason = useBuyReason()
  const guardados = useGuardados()
  const ambientes = useAmbientes()
  const pathname = usePathname()
  const controller = useStageController()
  const [qty, setQty] = useState(1)
  const [big, setBig] = useState(false)
  const [gifting, setGifting] = useState(false)
  const inCesta = cesta.lines.find((line) => line.slug === piece.slug)?.qty ?? 0
  const block = edition ? editionAddBlock(edition, now, inCesta > 0) : null
  const editionLine = (() => {
    if (!edition) return null
    switch (editionState(edition, now)) {
      case "onSale": {
        const endsIn = text.endsIn(edition, now)
        return endsIn ? `${text.left(edition)} · ${endsIn}` : text.left(edition)
      }
      case "mine":
        return t("edition.mine", { number: padEditionNumber(edition.mine!.number, edition.tirada), tirada: edition.tirada })
      case "upcoming":
        return text.numbered(edition)
      case "soldOut":
        return t("edition.soldOut", { tirada: edition.tirada })
      case "closed":
        return text.closedOn(edition)
    }
  })()

  // Esc closes the panel, unless a dialog above it (Ver en grande, the cesta) owns the key.
  const dialogOpen = big || cesta.open || gifting
  useEffect(() => {
    if (dialogOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [dialogOpen, onClose])

  const add = (count: number) => {
    if (block) return
    cesta.add(piece.slug, count)
    toast(t("added", { name: piece.name }), "success")
  }

  const price = fmtMoney(piece.price * (edition ? 1 : qty))
  const saved = guardados.isSaved(piece.slug)
  const ambiente = ambienteOf(ambientes.data ?? [], piece.slug)
  const ambienteHref = ambiente ? `${BIDKEA_BASE}/ambientes/${ambiente.slug}` : null

  return (
    <aside
      aria-label={t("panel")}
      className="bk-edge flex min-h-0 w-[400px] flex-none flex-col bg-bk-paper bkq-mid:w-[350px] bkq-short:w-[320px] bkq-narrow:!w-full bkq-narrow:border-l-0"
    >
      <div className="flex h-11 flex-none items-center gap-2 pl-4 pr-2 bkq-short:h-9">
        <button type="button" className={`${IB} !hidden !h-8 !w-8 bkq-narrow:!inline-flex`} onClick={onClose} aria-label={t("back")}>
          <BkIcon name="left" />
        </button>
        <span className={MONO}>{piece.code}</span>
        <span className="flex-1" />
        {/* Full screen under 760 «Volver» already closes it: one control per action. */}
        <button type="button" className={`${IB} !h-8 !w-8 bkq-narrow:!hidden`} onClick={onClose} aria-label={t("close")}>
          <BkIcon name="close" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 bkq-short:px-3">
        {big ? (
          // The one WebGL context is in «Ver en grande» now: the panel keeps the still in its place.
          <div className={`relative overflow-hidden border border-bk-line bg-bk-bg ${STAGE_H}`}>
            <img src={pieceStillUrl(piece.slug)} alt="" draggable={false} className="h-full w-full object-contain" />
          </div>
        ) : (
          <Stage3D
            slug={piece.slug}
            name={piece.name}
            size={piece.size}
            controller={controller}
            onOpenBig={() => setBig(true)}
            className={STAGE_H}
          />
        )}

        <div className="flex flex-col gap-3 pt-3.5 bkq-short:gap-2 bkq-short:pt-2">
          {/* At in-game height the name and a smaller tag share one row, so the price is above the fold. */}
          <div className="flex flex-wrap items-start gap-x-2.5 gap-y-3 bkq-short:flex-nowrap">
            <div className="min-w-0 flex-[1_1_100%] bkq-short:flex-1">
              <h2 className="font-bk text-2xl font-extrabold leading-[1.05] tracking-[.01em] bkq-short:truncate bkq-short:text-xl">{piece.name}</h2>
              <span className="block text-bk-dim bkq-short:truncate">{piece.description}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 bkq-short:flex-none bkq-short:flex-col bkq-short:items-end bkq-short:gap-0.5">
              <span className="whitespace-nowrap bg-bk-red px-3 py-1 text-[28px] font-extrabold tracking-[-.01em] text-white bkq-short:px-2 bkq-short:py-0.5 bkq-short:text-lg">
                {fmtMoney(piece.price)}
              </span>
              {inCesta > 0 ? (
                <span className="flex items-center gap-1 whitespace-nowrap text-xs font-bold text-bk-ok">
                  <BkIcon name="check" className="!h-3.5 !w-3.5" />
                  {t("inCesta", { count: inCesta })}
                </span>
              ) : null}
            </div>
          </div>
          {edition ? (
            <div className="flex flex-col gap-1.5 border-2 border-bk-ink px-2.5 py-2 text-[13px] bkq-short:flex-row bkq-short:items-center bkq-short:gap-2.5 bkq-short:py-1.5">
              <span className="bkq-short:bk-vh">
                {t.rich("edition.line", { serie: edition.serie, b: (chunks) => <b className="font-extrabold">{chunks}</b> })}
              </span>
              <div className="bkq-short:w-20 bkq-short:flex-none">
                <EditionBar pct={editionState(edition, now) === "soldOut" ? 100 : editionPctGone(edition)} label={text.left(edition)} />
              </div>
              {editionState(edition, now) === "onSale" ? (
                <>
                  <span className="bkq-short:hidden">{editionLine}</span>
                  <b className="hidden font-extrabold bkq-short:inline">{text.leftShort(edition, now)}</b>
                </>
              ) : (
                <span>{editionLine}</span>
              )}
            </div>
          ) : null}
          <Medidas w={piece.size.w} h={piece.size.h} d={piece.size.d} />
          {ambiente && ambienteHref && pathname !== ambienteHref ? (
            <Link href={ambienteHref} className={`${LINK} w-fit`}>
              {t("inAmbiente", { name: ambiente.name })}
              <BkIcon name="right" className="!h-4 !w-4" />
            </Link>
          ) : null}
          <span className="text-xs text-bk-dim">{t("payNote")}</span>
        </div>
      </div>

      <div className="flex flex-none flex-col gap-2 border-t border-bk-line px-4 py-2.5 bkq-short:gap-1 bkq-short:px-3 bkq-short:py-1.5">
        {block || reason ? (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-bk-redink">
            <BkIcon name="warn" className="!h-4 !w-4" />
            {block && edition
              ? t(`edition.reasons.${block}`, { starts: text.startsOn(edition) })
              : reason
                ? tReasons(reason)
                : null}
          </span>
        ) : null}
        <div className="flex items-center gap-2">
          {edition ? null : <QtyStepper value={qty} onChange={setQty} name={piece.name} />}
          <button
            type="button"
            className={`${BTN_PRI} ${LG} min-w-0 flex-1 !px-2.5 !text-[15px] bkq-short:!h-10 bkq-short:!text-sm`}
            onClick={() => add(edition ? 1 : qty)}
            disabled={Boolean(block)}
          >
            <span className="bkq-short:hidden">{t("add", { price })}</span>
            <span className="hidden bkq-short:inline">{t("addShort", { price })}</span>
          </button>
        </div>
        {guardados.enabled || !edition ? (
          <div className="flex items-center gap-1">
            {guardados.enabled ? (
              <button
                type="button"
                className={`${GHOST} -ml-2.5 bkq-short:!h-7`}
                aria-pressed={saved}
                onClick={() => guardados.toggle(piece)}
              >
                <BkIcon name="heart" className={`!h-[18px] !w-[18px] ${saved ? "!fill-bk-red !stroke-bk-red" : ""}`} />
                {saved ? t("saved") : t("save")}
              </button>
            ) : null}
            {edition ? null : (
              <button
                type="button"
                className={`${GHOST} bkq-short:!h-7 ${guardados.enabled ? "" : "-ml-2.5"}`}
                onClick={() => setGifting(true)}
                disabled={reason !== null}
              >
                <BkIcon name="gift" className="!h-[18px] !w-[18px]" />
                {t("gift")}
              </button>
            )}
          </div>
        ) : null}
      </div>

      {gifting ? <RegalarDialog piece={piece} onClose={() => setGifting(false)} /> : null}

      {big ? (
        <VerEnGrande
          piece={piece}
          controller={controller}
          onClose={() => setBig(false)}
          onAdd={() => add(edition ? 1 : qty)}
          addLabel={t("add", { price })}
          addDisabled={Boolean(block)}
        />
      ) : null}
    </aside>
  )
}
