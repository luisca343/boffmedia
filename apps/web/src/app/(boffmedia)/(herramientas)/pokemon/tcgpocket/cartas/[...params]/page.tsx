import type { Metadata } from "next"
import { gatedMetadata } from "@/app/(boffmedia)/(herramientas)/_components/gatedMetadata"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import { TcgpRouted } from "../../_components/TcgpRouted"

// Deep link — /cartas/<setId>/<cardId> (or /cartas/<cardId>). Opens the card's
// detail drawer over the card browser.
export async function generateMetadata(): Promise<Metadata> {
  return gatedMetadata("pokemon.tcgpocket.cards", async () => {
    const t = await getTranslations("pageMeta.herramientas")
    return { title: t("tcgpocketCarta.title"), description: t("tcgpocketCarta.description") }
  })
}

export default function TcgpCardDeepLink({ params }: { params: { params: string[] } }) {
  const parts = params.params || []
  const cardId = parts.length > 1 ? parts[parts.length - 1] : parts[0]
  return (
    <Suspense>
      <TcgpRouted view="cartas" cardId={cardId} />
    </Suspense>
  )
}
