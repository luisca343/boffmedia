import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import GarajeLayoutClient from "../garaje/layout-client"

export default function AlquileresLayout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/alquileres">
      <GarajeLayoutClient>{children}</GarajeLayoutClient>
    </CatalogScope>
  )
}
