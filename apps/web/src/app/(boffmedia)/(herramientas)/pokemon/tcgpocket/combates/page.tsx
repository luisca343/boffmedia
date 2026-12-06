import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { Empty, Button } from "@boffmedia/ui"

// Solo-battles data has no working backend yet (the /solobattles endpoint is
// disabled and getBattleData is unimplemented), so this view is on hold.
export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.tcgpocket.battles", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("tcgpocketCombates.title"), description: t("tcgpocketCombates.description") }
  })
}

export default async function TcgpCombatesPage() {
  // `tools.tcgpocket`, not `tcgpocket`: the strings moved into
  // @boffmedia/tools-pokemon with the tool, and the host merges that catalog in
  // under the package namespace.
  const t = await getTranslations("tools.tcgpocket")
  return (
    <div className="mx-auto grid min-h-[60vh] w-full max-w-[87.5rem] place-items-center p-[clamp(1.125rem,3vw,2.125rem)]">
      <Empty icon="sword" title={t("app.combates.title")} description={t("app.combates.lead")}>
        <Button variant="pri" icon="back" href="/pokemon/tcgpocket">{t("app.combates.back")}</Button>
      </Empty>
    </div>
  )
}
