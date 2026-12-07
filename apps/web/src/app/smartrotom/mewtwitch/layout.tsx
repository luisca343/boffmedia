import type { ReactNode } from "react"
import { AppQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { TwitchShell } from "./_components/shell/TwitchShell"

export default function MewtwitchLayout({ children }: { children: ReactNode }) {
  return (
    <AppQueryProvider>
      <TwitchShell>{children}</TwitchShell>
    </AppQueryProvider>
  )
}
