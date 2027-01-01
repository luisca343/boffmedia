"use client"

import { useQuery } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { MyApps } from "@/components/smartrotom/rewards/MyApps"
import { storeInstalled, type Card } from "@/components/smartrotom/rewards/store"
import { useOwnedApps } from "@/components/smartrotom/rewards/useOwnedApps"
import { rotomAuthedGETOrThrow } from "@/services/boffAPI"

export default function Store() {
  const uuid = useRotomUuid()
  return uuid ? <Catalogue key={uuid} uuid={uuid} /> : null
}

function Catalogue({ uuid }: { uuid: string }) {
  const t = useTranslations("smartrotom.rewards")
  const { apps } = useOwnedApps(uuid)
  const enabled = storeInstalled(apps.data ?? [])
  const cards = useQuery({
    queryKey: ["store-downloads", uuid],
    queryFn: () => rotomAuthedGETOrThrow<Card[]>("/recompensas/descargas"),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  })
  if (apps.isSuccess && !enabled) return null
  return (
    <main className="mx-auto h-full max-w-6xl overflow-y-auto bg-sr-panel p-4 text-sr-txt sm:p-8">
      {apps.isError || cards.isError ? (
        <p role="alert">
          {t("loadError")}{" "}
          <button type="button" onClick={() => void (apps.isError ? apps.refetch() : cards.refetch())}>
            {t("retry")}
          </button>
        </p>
      ) : !cards.data ? (
        <p role="status">{t("loading")}</p>
      ) : (
        <MyApps uuid={uuid} cards={cards.data} focusRequest={0} />
      )}
    </main>
  )
}
