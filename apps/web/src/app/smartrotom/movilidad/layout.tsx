import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import MovilidadLayoutClient from "./layout-client"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pageMeta.smartrotom")
  return { title: t("movilidad.title"), description: t("movilidad.description") }
}

// Catalogue scope for Movilidad and the two apps it is built from; the scope root (`.gp-app`) lives in layout-client.
export default function MovilidadLayout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/movilidad">
      <MovilidadLayoutClient>{children}</MovilidadLayoutClient>
    </CatalogScope>
  )
}
