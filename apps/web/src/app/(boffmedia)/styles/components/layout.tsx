import type { Metadata } from "next"
import type { ReactNode } from "react"

// An internal showcase, no longer linked from the footer: reachable by URL for
// developers, but it has no business in a search index.
export const metadata: Metadata = {
  title: "Componentes · Boffmedia",
  robots: { index: false, follow: false },
}

// Every face the showcase draws with is self-hosted in `styles/fonts.css`.
export default function ComponentsShowcaseLayout({ children }: { children: ReactNode }) {
  return children
}
