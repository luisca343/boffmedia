import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { MewRouted } from "../_components/MewRouted"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("misc.mewgenics-builder", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return {
      title: t("mewgenics.builder.title"),
      description: t("mewgenics.builder.description"),
    }
  })
}

export default function MewgenicsBuilderPage() {
  return <MewRouted screen="builder" />
}
