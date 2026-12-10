import { ScreenShell } from "../../_components/ScreenShell"
import { ConsultaTabs } from "../../_components/ConsultaTabs"
import { BackLink, OriginBackLink } from "../../_components/RefDetail"
import { AbilityDetailPane } from "../_components/AbilityDetailPane"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

export default async function AbilityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("pokedex")
  const { id } = await params
  const abilityKey = decodeURIComponent(id)

  return (
    <ScreenShell>
      <ConsultaTabs current="habilidades" />
      <Suspense fallback={<BackLink href="/smartrotom/pokedex/habilidades" label={t("habilidades_title")} />}>
        <OriginBackLink fallbackHref="/smartrotom/pokedex/habilidades" fallbackLabel={t("habilidades_title")} />
      </Suspense>
      <div className="max-w-[56rem]">
        <AbilityDetailPane abilityKey={abilityKey} level={1} />
      </div>
    </ScreenShell>
  )
}
