import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { TcgpRouted } from "./_components/TcgpRouted"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.tcgpocket", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("tcgpocket.title"), description: t("tcgpocket.description") }
  })
}

export default function TcgpPanelPage() {
  return (
    <Suspense>
      <TcgpRouted view="panel" />
    </Suspense>
  )
}
