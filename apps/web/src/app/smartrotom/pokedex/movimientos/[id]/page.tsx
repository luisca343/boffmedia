import { ScreenShell } from "../../_components/ScreenShell"
import { ConsultaTabs } from "../../_components/ConsultaTabs"
import { BackLink, OriginBackLink } from "../../_components/RefDetail"
import { MoveDetailPane } from "../_components/MoveDetailPane"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

export default async function MoveDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("pokedex")
  const { id } = await params
  const moveKey = decodeURIComponent(id)

  return (
    <ScreenShell>
      <ConsultaTabs current="movimientos" />
      <Suspense fallback={<BackLink href="/smartrotom/pokedex/movimientos" label={t("movimientos_title")} />}>
        <OriginBackLink fallbackHref="/smartrotom/pokedex/movimientos" fallbackLabel={t("movimientos_title")} />
      </Suspense>
      <div className="max-w-[56rem]">
        <MoveDetailPane moveKey={moveKey} level={1} />
      </div>
    </ScreenShell>
  )
}
