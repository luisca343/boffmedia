import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { MyrientDownloader } from "@boffmedia/tools-misc"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("misc.myrient", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("myrient.title"), description: t("myrient.description") }
  })
}

export default function MyrientPage() {
  return <MyrientDownloader />
}
