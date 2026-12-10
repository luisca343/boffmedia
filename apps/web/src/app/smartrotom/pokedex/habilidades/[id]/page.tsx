import { ScreenShell } from "../../_components/ScreenShell"
import { ConsultaTabs } from "../../_components/ConsultaTabs"
import { BackLink } from "../../_components/RefDetail"
import { AbilityDetailPane } from "../_components/AbilityDetailPane"
import { getTranslations } from "next-intl/server"

export default async function AbilityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("pokedex")
  const { id } = await params
  const abilityKey = decodeURIComponent(id)

  return (
    <ScreenShell>
      <ConsultaTabs current="habilidades" />
      <BackLink href="/smartrotom/pokedex/habilidades" label={t("habilidades_title")} />
      <div className="max-w-[56rem]">
        <AbilityDetailPane abilityKey={abilityKey} level={1} />
      </div>
    </ScreenShell>
  )
}
