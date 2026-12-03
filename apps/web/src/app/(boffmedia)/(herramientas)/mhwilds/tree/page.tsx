import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { WeaponTreeView } from "@boffmedia/tools-mhwilds"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("mhwilds.tree", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("mhwildsTree.title"), description: t("mhwildsTree.description") }
  })
}

export default function WeaponTreePage() {
  return <WeaponTreeView />
}
