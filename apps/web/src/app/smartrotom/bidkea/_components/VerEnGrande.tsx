"use client"

import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { fmtMoney } from "../_utils/money"
import { BkIcon } from "./BkIcon"
import { Stage3D, type StageController } from "./Stage3D"

/**
 * Bidkea's scope-root classes: every `--bk-*` token resolves off `.bk-app`, so anything portaled to
 * `document.body` (this dialog, the cesta sheet) has to carry them again through ModalShell's `scope`.
 */
export const BK_SCOPE = "bk-app font-bk text-bk-ink"

export interface VerEnGrandePiece {
  slug: string
  name: string
  description: string
  price: number
  size: { w: number; h: number; d: number }
}

export interface VerEnGrandeProps {
  piece: VerEnGrandePiece
  /** The panel's stage controller: the view (turn, Escala, auto-turn) carries over unchanged. */
  controller: StageController
  onClose: () => void
  /** Adds the panel's quantity to the cesta (the stepper lives in the panel). */
  onAdd: () => void
  /** The panel's own add label, «Añadir a la cesta · total», so the quantity and price show here too. */
  addLabel: string
  addDisabled?: boolean
}

/**
 * «Ver en grande»: the same live model, large, in a dialog. The panel unmounts its stage while this
 * is open (the caller renders one or the other), so the single WebGL context moves here and back.
 * Esc, × and the scrim return to the panel.
 */
export function VerEnGrande({ piece, controller, onClose, onAdd, addLabel, addDisabled = false }: VerEnGrandeProps) {
  const t = useTranslations("bidkea.grande")
  const tStage = useTranslations("bidkea.stage")
  const tCard = useTranslations("bidkea.catalogo.card")
  const { w, h, d } = piece.size
  return (
    <ModalShell
      onClose={onClose}
      label={t("label")}
      scope={BK_SCOPE}
      scrimClassName="z-[60] flex items-center justify-center bg-bk-scrim p-3"
      className="flex max-h-full w-full max-w-[1100px] flex-col overflow-hidden border-2 border-bk-ink bg-bk-paper text-[14px] font-medium leading-[1.35] outline-none"
    >
      <div className="flex flex-none flex-wrap items-center gap-3 py-2 pl-5 pr-3">
        <div className="min-w-0">
          <h2 className="font-bk text-xl font-extrabold">{piece.name}</h2>
          <span className="text-bk-dim">
            {piece.description} · {tCard("dims", { w, h, d })}
          </span>
        </div>
        <span className="flex-1" />
        <span className="whitespace-nowrap bg-bk-red px-[7px] py-0.5 text-[15px] font-extrabold tracking-[-.01em] text-white">
          {fmtMoney(piece.price)}
        </span>
        <button
          type="button"
          onClick={onAdd}
          disabled={addDisabled}
          className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[3px] border-2 border-bk-red bg-bk-red px-4 font-bold text-white hover:shadow-[inset_0_0_0_99px_rgba(0,0,0,.12)] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-bk-ink"
        >
          {addLabel}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-[3px] hover:bg-bk-board focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-bk-ink"
        >
          <BkIcon name="close" />
        </button>
      </div>
      <Stage3D
        slug={piece.slug}
        name={piece.name}
        size={piece.size}
        controller={controller}
        large
        className="h-[min(640px,calc(100dvh-9rem))] min-h-[240px]"
      />
      <p className="flex-none px-5 py-2 text-right font-bk-mono text-xs font-medium text-bk-dim">{tStage("drag")}</p>
    </ModalShell>
  )
}
