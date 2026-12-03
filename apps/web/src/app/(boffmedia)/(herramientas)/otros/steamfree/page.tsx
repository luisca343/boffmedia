import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { SteamFreeView } from "@boffmedia/tools-misc"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("misc.steamfree", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("steamfree.title"), description: t("steamfree.description") }
  })
}

export default function SteamFreePage() {
  return <SteamFreeView />
}
