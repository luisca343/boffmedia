"use client"

import { useTranslations } from "next-intl"
import { Button, ToolHeader } from "@boffmedia/ui"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"
import { buildCategory } from "@/components/boffmedia/ui/tools/tools-data"
import { ToolGrid } from "@/components/boffmedia/ui/tools/ToolGrid"
import { TxSection } from "@/components/boffmedia/ui/tools/TxSection"

export default function VgcPage() {
  const t = useTranslations()
  const access = useToolAccessView()
  const pokemon = buildCategory("pokemon", t, access)
  const tools = [...(pokemon?.otherTools ?? []), ...(pokemon?.featuredTool ? [pokemon.featuredTool] : [])]
  const preparation = tools.filter(tool => [
    "/pokemon/teambuilder", "/pokemon/battlesim", "/pokemon/vgc/damage-calculator", "/pokemon/vgc/speed",
  ].includes(tool.href))
  const analysis = tools.filter(tool => ["/pokemon/vgc/meta", "/pokemon/vgc/tracker"].includes(tool.href))

  return (
    <div data-ds="boffmedia">
      <ToolHeader title={t("torneos.listing.tools")} description={t("torneos.listing.hubDescription")} />
      <div className="mb-8 flex flex-wrap gap-3">
        <Button variant="pri" icon="trophy" href="/torneos?mode=vgc">{t("torneos.listing.compete")}</Button>
        <Button href="/torneos/circuito">{t("torneos.listing.circuit")}</Button>
        <Button href="/pokemon">{t("games.pokemon.name")}</Button>
      </div>
      {preparation.length > 0 && (
        <TxSection title={t("torneos.listing.prepare")}><ToolGrid tools={preparation} /></TxSection>
      )}
      {analysis.length > 0 && (
        <TxSection title={t("torneos.listing.analyze")} description={t("torneos.listing.sources")}>
          <ToolGrid tools={analysis} />
        </TxSection>
      )}
    </div>
  )
}
