import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import GpsLayoutClient from "./layout-client"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pageMeta.smartrotom")
  return { title: t("gps.title"), description: t("gps.description") }
}

// Catalogue scope for the GPS namespace; the scope root (`.gp-app`) lives in layout-client.
export default function GpsLayout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/gps">
      <GpsLayoutClient>{children}</GpsLayoutClient>
    </CatalogScope>
  )
}
