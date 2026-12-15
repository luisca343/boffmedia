"use client"

import type { ReactNode } from "react"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { BkEmpty } from "../_components/CatalogueStates"
import { BTN_PRI } from "../_components/classes"
import { RecogerButton, RecogidaMessages } from "../_components/RecogidaActions"
import { RecogidaBoxes } from "../_components/RecogidaBoxes"
import { useBidkeaAccount, useCatalogue, useOrders } from "../_hooks/queries"
import { useRecoger } from "../_hooks/useRecoger"

/**
 * Recogida: what the player has paid and not yet collected, and the last pieces collected. The list
 * shows everywhere; «Recoger todo» works only in game with a jar that can deliver skins.
 */
export default function RecogidaPage() {
  const t = useTranslations("bidkea")
  const account = useBidkeaAccount()
  const catalogue = useCatalogue()
  const orders = useOrders()
  const recoger = useRecoger()

  let body: ReactNode
  if (account.state === "signedOut" || account.state === "unlinked") {
    body = (
      <BkEmpty
        title={t(`buy.reasons.${account.state}`)}
        action={
          account.state === "signedOut" ? (
            <button type="button" className={BTN_PRI} onClick={() => void signIn("boffmedia", { callbackUrl: window.location.href })}>
              {t("shell.banner.signIn")}
            </button>
          ) : undefined
        }
      />
    )
  } else if (account.state === "loading" || orders.isPending) {
    body = (
      <div aria-busy="true" aria-label={t("recogida.loading")} className="flex flex-col gap-3">
        <i className="block h-[76px] animate-bk-pulse border-2 border-bk-line bg-bk-board motion-reduce:animate-none" />
        <i className="block h-40 animate-bk-pulse border border-bk-line bg-bk-board motion-reduce:animate-none" />
      </div>
    )
  } else if (orders.isError) {
    body = (
      <BkEmpty
        alert
        title={t("recogida.error.title")}
        body={t("recogida.error.body")}
        action={
          <button type="button" className={BTN_PRI} onClick={() => void orders.refetch()}>
            {t("catalogo.error.retry")}
          </button>
        }
      />
    )
  } else {
    body = (
      <RecogidaBoxes
        pending={orders.data.pending}
        delivered={orders.data.delivered}
        sent={orders.data.sent ?? []}
        pieces={catalogue.data}
        messages={<RecogidaMessages inGame={recoger.inGame} jar={recoger.jar} outcome={recoger.outcome} />}
        action={
          <RecogerButton
            inGame={recoger.inGame}
            jar={recoger.jar}
            outcome={recoger.outcome}
            delivering={recoger.delivering}
            onCollect={() => void recoger.collect()}
          />
        }
      />
    )
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-4 bkq-short:mb-2.5">
        <h1 className="font-bk text-[26px] font-extrabold leading-[1.1] tracking-[-.02em] bkq-short:text-xl">{t("recogida.title")}</h1>
        <p className="max-w-[60ch] text-bk-dim bkq-short:hidden">{t("recogida.intro")}</p>
      </div>
      {body}
    </>
  )
}
