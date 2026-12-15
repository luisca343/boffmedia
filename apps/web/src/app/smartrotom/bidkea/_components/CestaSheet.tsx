"use client"

import { useMemo } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useBalance, useBuyReason, useCatalogue } from "../_hooks/queries"
import { useCesta } from "../_hooks/useCesta"
import { useCheckout } from "../_hooks/useCheckout"
import { confirmTotal, lineSignature } from "../_utils/attempt"
import { cestaCount, cestaTotal, indexBySlug } from "../_utils/cesta"
import { BkIcon } from "./BkIcon"
import { BkEmpty } from "./CatalogueStates"
import { CestaLine } from "./CestaLine"
import { BTN_PRI, IB, MONO } from "./classes"
import { PaidStamp } from "./PaidStamp"
import { PayFooter } from "./PayFooter"
import { BIDKEA_BASE } from "./TopBar"
import { BK_SCOPE } from "./VerEnGrande"

/**
 * The cesta: a right slide-over (a bottom sheet under 760) on ModalShell, so focus is trapped and
 * Esc, × and the scrim close it, except while «Pagando». Lines are priced from the live catalogue;
 * the footer pays them in one call; the receipt replaces the list once paid (RF-19..RF-27).
 * Portaled: viewport media queries here, not the `bk` container variants.
 */
export function CestaSheet() {
  const t = useTranslations("bidkea.cesta")
  const tShell = useTranslations("bidkea.shell.cesta")
  const router = useRouter()
  const cesta = useCesta()
  const catalogue = useCatalogue()
  const balance = useBalance()
  const reason = useBuyReason()
  const checkout = useCheckout()

  const bySlug = useMemo(() => indexBySlug(catalogue.data ?? []), [catalogue.data])
  const rows = cesta.lines.flatMap((line) => {
    const piece = bySlug.get(line.slug)
    return piece ? [{ line, piece }] : []
  })
  const total = cestaTotal(
    cesta.lines.filter((line) => !cesta.withdrawn.has(line.slug)),
    catalogue.data ?? [],
  )
  const withdrawnName = rows.find((row) => cesta.withdrawn.has(row.line.slug))?.piece.name ?? null
  const payable = cesta.lines.filter((line) => !cesta.withdrawn.has(line.slug))
  const sig = lineSignature(payable)
  // The refusal no longer applies once its withdrawn lines are removed, or, when it named no line
  // (W7: shown with the generic copy and Pagar disabled), once the cesta changed.
  const stale =
    checkout.refusal?.kind === "unavailable" &&
    (checkout.refusal.slugs.length > 0 ? cesta.withdrawn.size === 0 : checkout.refusal.sig !== sig)
  const refusal = stale ? null : checkout.refusal
  // A payment of unknown outcome is settled before anything else is paid (RF-27, review W3), and
  // Pagar names the total it carries when that is not the live one (W-M2).
  const unconfirmed = checkout.unconfirmed
    ? {
        total: checkout.unconfirmed.body.expectedTotal,
        sameBasket: checkout.unconfirmed.sig === sig,
        confirm: confirmTotal(checkout.unconfirmed, sig, total) !== null,
      }
    : null

  const close = () => {
    if (checkout.paying) return
    cesta.setOpen(false)
    checkout.reset()
  }
  const goTo = (href: string) => {
    close()
    router.push(href)
  }

  const paid = checkout.result
  const empty = !paid && cesta.lines.length === 0

  return (
    <ModalShell
      onClose={close}
      label={t("title")}
      scope={BK_SCOPE}
      closeOnEscape={!checkout.paying}
      closeOnScrim={!checkout.paying}
      scrimClassName="z-[60] flex justify-end bg-bk-scrim text-[14px] font-medium leading-[1.35] max-[760px]:items-end"
      className="bk-edge flex h-full w-[420px] max-w-full flex-col bg-bk-paper outline-none max-[760px]:h-[85dvh] max-[760px]:w-full max-[760px]:border-l-0 max-[760px]:border-t-2 max-[760px]:border-t-bk-ink [@media(max-height:520px)]:w-[380px] [@media(max-height:520px)]:max-[760px]:h-full"
    >
      <div className="flex h-[52px] flex-none items-center gap-2 border-b-2 border-bk-ink pl-4 pr-2 [@media(max-height:520px)]:h-10">
        <h2 className="font-bk text-lg font-extrabold">{t("title")}</h2>
        {!paid && cesta.lines.length > 0 ? <span className={MONO}>{t("count", { count: cestaCount(cesta.lines) })}</span> : null}
        <span className="flex-1" />
        <button type="button" className={IB} onClick={close} disabled={checkout.paying} aria-label={tShell("close")}>
          <BkIcon name="close" />
        </button>
      </div>

      {paid ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PaidStamp result={paid} onRecogida={() => goTo(`${BIDKEA_BASE}/recogida`)} onKeepLooking={close} />
        </div>
      ) : empty ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <BkEmpty
            title={t("empty.title")}
            body={t("empty.body")}
            action={
              <button type="button" className={BTN_PRI} onClick={() => goTo(BIDKEA_BASE)}>
                {t("empty.cta")}
              </button>
            }
          />
        </div>
      ) : (
        <>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {rows.map(({ line, piece }) => (
              <CestaLine
                key={line.slug}
                piece={piece}
                qty={line.qty}
                withdrawn={cesta.withdrawn.get(line.slug) ?? null}
                numbered={cesta.numbered.has(line.slug)}
                frozen={checkout.paying}
                onQty={(qty) => cesta.setQty(line.slug, qty)}
                onRemove={() => cesta.remove(line.slug)}
              />
            ))}
          </ul>
          <PayFooter
            total={total}
            balance={balance.data}
            reason={reason}
            paying={checkout.paying}
            refusal={refusal}
            unconfirmed={unconfirmed}
            withdrawnName={withdrawnName}
            onPay={() => void checkout.pay(payable, total)}
          />
        </>
      )}
    </ModalShell>
  )
}
