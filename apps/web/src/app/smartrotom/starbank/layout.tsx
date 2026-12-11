import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import ClientLayout from "./layout-client"

// The Starbank catalogue (smartrotom/starbank.json) is scoped to this prefix; the shell
// itself is client-side and lives in layout-client.tsx.
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/starbank">
      <ClientLayout>{children}</ClientLayout>
    </CatalogScope>
  )
}
