"use client"

import { useTranslations } from "next-intl"
import { useArcadeUuid } from "../_hooks/queries"
import { Panel } from "../_components/ui"
import { PremiosHeader } from "../_components/PremiosHeader"
import { DeliveryList } from "./_components/DeliveryList"

export default function EntregasPage() {
  const t = useTranslations("arcade")
  const uuid = useArcadeUuid()

  return (
    <>
      <PremiosHeader />
      {uuid ? (
        <DeliveryList />
      ) : (
        <Panel tone="deep">
          <p role="alert" className="font-ar text-[0.8125rem] text-ar-amber">
            {t("entregas.loginRequired")}
          </p>
        </Panel>
      )}
    </>
  )
}
