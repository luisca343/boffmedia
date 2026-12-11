"use client"
import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { useCrumbLabels } from "@/components/smartrotom/behavior/crumbLabels"
import { useLoadPokedex, usePokedexData } from "@/hooks/usePokedexData"
import { LiveReadingProvider } from "./_hooks/LiveReading"
import { useLook } from "./_hooks/useLook"
import { PokedexBand } from "./_components/PokedexBand"
import { ScreenLoading } from "./_components/ScreenState"

const HOME = "/smartrotom/pokedex"
const REGISTRO = `${HOME}/registro`

// The orange band is the app's frame: it shows in the screen's rounded top corners. The registry keeps
// its own full-bleed layout and renders without the band. Inicio never waits behind the loading screen:
// it draws its own loading state.
export default function PokedexLayout({ children }: { children: ReactNode }) {
  useLoadPokedex()
  const { isLoading } = usePokedexData()
  const [look] = useLook()
  const t = useTranslations("pokedex")
  // The shell's breadcrumb names each screen as the band and the tabs do, not by its URL slug.
  useCrumbLabels({
    entrada: t("index.title"),
    localizacion: t("localizacion_title"),
    "mi-pokedex": t("mine.title"),
    tipos: t("consulta.tab.tipos"),
    movimientos: t("consulta.tab.movimientos"),
    habilidades: t("consulta.tab.habilidades"),
    comparar: t("comparar.title"),
    registro: t("registro.title"),
  })
  const pathname = usePathname() ?? ""
  const bare = pathname === REGISTRO || pathname.startsWith(`${REGISTRO}/`)

  return (
    <div data-look={look} className="pk-app flex h-full flex-col overflow-hidden bg-pk-band font-pk text-pk-tx-1 antialiased">
      <LiveReadingProvider>
        {bare ? (
          <div className="min-h-0 flex-1 overflow-hidden bg-pk-gr-0">{children}</div>
        ) : (
          <>
            <PokedexBand />
            <div className="pk-screen min-h-0 flex-1 overflow-hidden rounded-t-[10px] bg-pk-gr-0">
              {isLoading && pathname !== HOME ? <ScreenLoading /> : children}
            </div>
          </>
        )}
      </LiveReadingProvider>
    </div>
  )
}
