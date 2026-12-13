import type { ReactNode } from "react"
import ClientLayout from "./layout-client"

/** Previous tools (gt-*): own officer gate and chrome, shared root above in ../layout.tsx. */
export default function Layout({ children }: { children: ReactNode }) {
  return <ClientLayout>{children}</ClientLayout>
}
