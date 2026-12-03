import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { SorteosView } from "@boffmedia/tools-misc"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("misc.sorteos", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("sorteos.title"), description: t("sorteos.description") }
  })
}

export default function SorteosPage() {
  return <SorteosView />
}
