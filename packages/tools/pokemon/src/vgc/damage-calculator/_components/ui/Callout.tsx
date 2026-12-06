import * as React from "react"
import { Banner } from "@boffmedia/ui"

// contextual note (info | warn).
export function Callout({ tone = "info", children }: { tone?: "info" | "warn"; children: React.ReactNode }) {
  return <Banner tone={tone}>{children}</Banner>
}
