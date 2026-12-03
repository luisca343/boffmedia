import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { SpeedTiersView } from "@boffmedia/tools-pokemon"
import { VgcRouted } from "../_components/VgcRouted"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.vgc-speed", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("vgcSpeed.title"), description: t("vgcSpeed.description") }
  })
}

export default function Page() {
  return (
    <Suspense>
      <VgcRouted>
        <SpeedTiersView />
      </VgcRouted>
    </Suspense>
  )
}
