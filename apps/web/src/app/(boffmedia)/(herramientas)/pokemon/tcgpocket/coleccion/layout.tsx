import type { ReactNode } from "react"
import { ToolGate } from "@/app/(boffmedia)/(herramientas)/_components/ToolGate"

export default function Layout({ children }: { children: ReactNode }) {
  return <ToolGate id="pokemon.tcgpocket.collection">{children}</ToolGate>
}
