import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.vgc-meta", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("vgcMetaEspecie.title"), description: t("vgcMetaEspecie.description") }
  })
}

export default function VgcMetaSpeciesPage() {
  return null;
}
