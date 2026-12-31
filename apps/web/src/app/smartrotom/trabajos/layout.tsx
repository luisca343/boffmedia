import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import GarajeLayoutClient from "../garaje/layout-client"

export default function TrabajosLayout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/trabajos">
      <GarajeLayoutClient>{children}</GarajeLayoutClient>
    </CatalogScope>
  )
}
