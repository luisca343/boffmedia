import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { PmdSkyRouted } from "./_components/PmdSkyRouted"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.pmdsky", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("pmdsky.title"), description: t("pmdsky.description") }
  })
}

export default function PmdPage() {
  return (
    <Suspense>
      <PmdSkyRouted />
    </Suspense>
  )
}
