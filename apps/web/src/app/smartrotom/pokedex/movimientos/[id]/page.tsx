import { ScreenShell } from "../../_components/ScreenShell"
import { BackLink } from "../../_components/RefDetail"
import { MoveDetailPane } from "../_components/MoveDetailPane"
import { getTranslations } from "next-intl/server"

export default async function MoveDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("pokedex")
  const { id } = await params
  const moveKey = decodeURIComponent(id)

  return (
    <ScreenShell>
      <BackLink href="/smartrotom/pokedex/movimientos" label={t("movimientos_title")} />
      <div className="max-w-[56rem]">
        <MoveDetailPane moveKey={moveKey} level={1} />
      </div>
    </ScreenShell>
  )
}
