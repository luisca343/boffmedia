import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { BestiaryView } from "@boffmedia/tools-mhwilds"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("mhwilds.bestiary", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("mhwildsMonsters.title"), description: t("mhwildsMonsters.description") }
  })
}

export default function BestiaryPage() {
  return <BestiaryView />
}
