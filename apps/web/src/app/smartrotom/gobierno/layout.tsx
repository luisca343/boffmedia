import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import { GobiernoRoot } from "./_components/GobiernoRoot"

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/gobierno">
      <GobiernoRoot>{children}</GobiernoRoot>
    </CatalogScope>
  )
}
