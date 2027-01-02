import type { ReactNode } from "react"
import "@/components/smartrotom/vial/vial.css"
import "./viaria.css"
import "./oficios.css"
import "./empleo.css"
import { CatalogScope } from "@/i18n/CatalogScope"
import { GobiernoRoot } from "./_components/GobiernoRoot"

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/gobierno">
      <GobiernoRoot>{children}</GobiernoRoot>
    </CatalogScope>
  )
}
