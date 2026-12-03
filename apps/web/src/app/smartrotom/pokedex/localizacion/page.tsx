import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { getTranslations } from "next-intl/server"
import { connection } from "next/server"
import { ScreenShell } from "../_components/ScreenShell"
import { PageHead, MetaStat } from "../_components/PageHead"
import { getTranslatedBiomeName, isVisibleBiome } from "@/utils/pokemonTranslations"
import { ScreenMessage } from "../_components/ScreenState"
import { BiomeIndex } from "./_components/BiomeIndex"

export default async function LocalizacionPage() {
  await connection()
  const t = await getTranslations("pokedex")
  const res = await PokemonService.getBiomes()
  const raw = (res.success ? res.data : undefined) ?? []
  // Names are resolved here so the client search matches what the player reads.
  const biomes = raw
    .filter((b) => isVisibleBiome(b.name))
    .map((b) => ({ id: b.name, name: getTranslatedBiomeName(b.name, t), count: b.count }))

  return (
    <ScreenShell>
      {/* No "species" total: summing per-biome counts counts the same Pokémon once per biome. */}
      <PageHead
        title={t("localizacion_title")}
        desc={t("localizacion_desc")}
        meta={<MetaStat label={t("localizacion_biomes")} value={biomes.length} />}
      />

      {!res.success ? (
        <ScreenMessage tone="error" title={t("ref_load_error")} hint={t("ref_load_error_hint")} />
      ) : biomes.length === 0 ? (
        <ScreenMessage title={t("localizacion_no_biomes")} />
      ) : (
        <BiomeIndex biomes={biomes} />
      )}
    </ScreenShell>
  )
}
