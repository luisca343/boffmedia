import type { ReactNode } from "react"
import { AppQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { TubeShell } from "./_components/shell/TubeShell"

export default function MewtubeLayout({ children }: { children: ReactNode }) {
  return (
    <AppQueryProvider>
      <TubeShell>{children}</TubeShell>
    </AppQueryProvider>
  )
}
