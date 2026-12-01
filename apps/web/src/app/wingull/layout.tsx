import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"

export default function WingullLayout({ children }: { children: ReactNode }) {
  return <CatalogScope prefix="/wingull">{children}</CatalogScope>
}
