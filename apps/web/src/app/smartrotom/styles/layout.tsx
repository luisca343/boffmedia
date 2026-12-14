import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"

// The showcase renders the Rooker and Wigglypop kits, whose components read
// their own scoped namespaces — see the /smartrotom/styles entry in i18n/scopes.ts.
export default function SmartRotomStylesLayout({ children }: { children: ReactNode }) {
  return <CatalogScope prefix="/smartrotom/styles">{children}</CatalogScope>
}
