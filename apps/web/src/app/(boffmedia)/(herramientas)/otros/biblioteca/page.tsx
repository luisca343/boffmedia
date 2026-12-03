import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { BibliotecaView } from "@boffmedia/tools-misc"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("misc.biblioteca", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("biblioteca.title"), description: t("biblioteca.description") }
  })
}

export default function BibliotecaPage() {
  return <BibliotecaView />
}
