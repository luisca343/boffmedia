import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"

// The page only forwards to Movilidad; the scope names the catalogue the planner in this folder reads.
export default function GpsLayout({ children }: { children: ReactNode }) {
  return <CatalogScope prefix="/smartrotom/gps">{children}</CatalogScope>
}
