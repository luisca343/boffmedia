import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"

// The page only forwards to Movilidad; the scope names the catalogue the panels of this folder read.
export default function GarajeLayout({ children }: { children: ReactNode }) {
  return <CatalogScope prefix="/smartrotom/garaje">{children}</CatalogScope>
}
