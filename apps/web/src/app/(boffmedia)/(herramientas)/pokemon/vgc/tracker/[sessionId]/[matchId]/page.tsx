import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { TrackerApp } from "@boffmedia/tools-pokemon"
import { VgcRouted } from "../../../_components/VgcRouted"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.vgc-tracker", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("vgcTrackerPartida.title"), description: t("vgcTrackerPartida.description") }
  })
}

export default function Page() {
  return (
    <Suspense>
      <VgcRouted>
        <TrackerApp />
      </VgcRouted>
    </Suspense>
  )
}
