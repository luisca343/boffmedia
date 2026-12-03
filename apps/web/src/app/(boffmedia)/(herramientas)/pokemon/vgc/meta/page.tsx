import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.vgc-meta", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("vgcMeta.title"), description: t("vgcMeta.description") }
  })
}

export default function VgcMetaPage() {
  return null;
}
