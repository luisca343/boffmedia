import type { ReactNode } from "react"
import { MinaHome } from "../_components/MinaHome"

export default function MenuLayout({ children }: { children: ReactNode }) {
  return <MinaHome>{children}</MinaHome>
}
