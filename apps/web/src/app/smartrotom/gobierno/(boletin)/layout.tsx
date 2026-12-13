import type { ReactNode } from "react"
import { BoletinShell } from "../_components/shell/BoletinShell"

/** The «Boletín oficial» shell: Sede at the root, Despacho under /despacho. Shared root is ../layout.tsx. */
export default function Layout({ children }: { children: ReactNode }) {
  return <BoletinShell>{children}</BoletinShell>
}
