import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import GarajeLayoutClient from "./layout-client"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pageMeta.smartrotom")
  return { title: t("garaje.title"), description: t("garaje.description") }
}

// Catalogue scope for the Garaje namespace; the scope root (`.gj-app`) lives in layout-client.
export default function GarajeLayout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/garaje">
      <GarajeLayoutClient>{children}</GarajeLayoutClient>
    </CatalogScope>
  )
}
