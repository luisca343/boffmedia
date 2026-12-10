import type { ReactNode } from "react"
import { preload } from "react-dom"
import { CatalogScope } from "@/i18n/CatalogScope"
import ClientLayout from "./layout-client"

// The Pokédex body faces are asked for before first paint, so the band and the board do not shift when they swap in (CLS).
const FACES = [
  "/boffmedia/fonts/IBM%20Plex%20Sans/IBMPlexSans-Variable-latin.woff2",
  "/boffmedia/fonts/IBM%20Plex%20Mono/IBMPlexMono-Regular-latin.woff2",
  "/boffmedia/fonts/IBM%20Plex%20Mono/IBMPlexMono-Medium-latin.woff2",
  "/boffmedia/fonts/IBM%20Plex%20Mono/IBMPlexMono-SemiBold-latin.woff2",
]

export default function Layout({ children }: { children: ReactNode }) {
  for (const href of FACES) preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" })
  return (
    <CatalogScope prefix="/smartrotom/pokedex">
      <ClientLayout>{children}</ClientLayout>
    </CatalogScope>
  )
}
