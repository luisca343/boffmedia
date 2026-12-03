import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { DamageCalculatorView } from "@boffmedia/tools-pokemon"
import { VgcRouted } from "../_components/VgcRouted"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.vgc-calc", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("vgcDamageCalculator.title"), description: t("vgcDamageCalculator.description") }
  })
}

export default function Page() {
  return (
    <Suspense>
      <VgcRouted>
        <DamageCalculatorView />
      </VgcRouted>
    </Suspense>
  )
}
