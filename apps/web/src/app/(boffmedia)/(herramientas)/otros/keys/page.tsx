import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { KeysGate } from "./_components/KeysGate"

export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("misc.keys", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("keys.title"), description: t("keys.description") }
  })
}

export default function KeysPage() {
  return <KeysGate />
}
