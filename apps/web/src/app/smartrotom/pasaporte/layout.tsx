import type { ReactNode } from "react"
import { CatalogScope } from "@/i18n/CatalogScope"
import ClientLayout from "./layout-client"

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <CatalogScope prefix="/smartrotom/pasaporte">
      <ClientLayout>{children}</ClientLayout>
    </CatalogScope>
  )
}
