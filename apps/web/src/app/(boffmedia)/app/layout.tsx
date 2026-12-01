import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"

export default function AppDownloadLayout({ children }: { children: ReactNode }) {
  return <CatalogScope prefix="/app">{children}</CatalogScope>
}
