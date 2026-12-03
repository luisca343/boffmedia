import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { ArmorCatalogView } from "@boffmedia/tools-mhwilds"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("mhwilds.armor", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("mhwildsArmor.title"), description: t("mhwildsArmor.description") }
  })
}

export default function ArmorPage() {
  return <ArmorCatalogView />
}
