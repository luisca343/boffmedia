import { EvoTree } from "./_components/EvoTree"
import { SpawnInfo } from "../../_types/spawnInfo"
import { GenderProperties, Pokemon } from "@/types/Pokemon"
import type { SubTree } from "@/types/pokedex"
import { StatsTable } from "./_components/StatsTable"
import { BreedingSection } from "./_components/BreedingSection"
import { behaviourLine } from "./_utils/entryFacts"
import { SpawnTable } from "./_components/SpawnTable"
import { EntryHeader } from "./_components/EntryHeader"
import { BasicInfo } from "./_components/ClientBasicInfo"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { UnifiedMovesTable } from "./_components/MovesTable"
import { getFormName, getPokemonId } from "../../dexUtils"
import Link from "next/link"
import { ArrowRightIcon } from "@boffmedia/ui"
import PokemonList from "./_components/PokemonList"
import { TypeEffectivenessSection } from "./_components/TypeEffectivenessSection"
import { PalettesSection } from "./_components/PalettesSection"
import { EntryVariantProvider, type GenderPalettes } from "./_components/EntryVariantContext"
import { getTranslations } from "next-intl/server"
import { connection } from "next/server"
import { isVisibleBiome } from "@/utils/pokemonTranslations"
import { ScreenShell } from "../../_components/ScreenShell"
import { ScreenMessage } from "../../_components/ScreenState"
import { Gate } from "./_components/KnowledgeGate"

// A missing entry or form is one line in the voice, not a bare heading (plain props: this is a server component).
function NotFound({ title }: { title: string }) {
  return (
    <ScreenShell>
      <ScreenMessage title={title} />
    </ScreenShell>
  )
}

// One heading grammar for every section: number, title, optional count/context, optional
// action, and a divider underneath that structures the page instead of boxes.
function SectionHead({
  num,
  title,
  meta,
  sub,
  action,
}: {
  num: string
  title: string
  meta?: React.ReactNode
  sub?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-pk-ln-1 pb-2.5">
      <h2 className="m-0 flex items-baseline gap-2.5 font-pc-display text-[1.375rem] font-bold leading-tight text-pk-tx-1">
        <span className="font-pk-mono text-[0.8125rem] font-medium text-pk-primary-300">{num}</span>
        {title}
        {meta && <span className="font-pk-mono text-[0.8125rem] font-normal text-pk-tx-3">{meta}</span>}
      </h2>
      {sub && <span className="text-[0.75rem] text-pk-tx-3">{sub}</span>}
      {action && <div className="ml-auto">{action}</div>}
    </div>
  )
}

/** The species it evolves from, found in the evolution tree: the node whose `evos` holds this dex. */
function findEvolvesFrom(tree: SubTree | undefined, dex: number): { name: string; dex: number; level?: number } | null {
  const walk = (nodes: SubTree): { name: string; dex: number; level?: number } | null => {
    for (const node of Object.values(nodes)) {
      for (const child of Object.values(node.evos ?? {})) {
        if (child.dex === dex) {
          const leveling = child.methods?.find((m) => m.evoType === "leveling" && m.level)
          return { name: node.pkm, dex: node.dex, level: leveling?.level }
        }
      }
      const deeper = walk(node.evos ?? {})
      if (deeper) return deeper
    }
    return null
  }
  return tree ? walk(tree) : null
}

export default async function EntradaPokedex({ params }: any) {
  await connection()
  const t = await getTranslations("pokedex")
  const resolvedParams = await params
  if (!resolvedParams.params) return <PokemonList />

  let [pokemonIndex, formIndex] = resolvedParams.params as [number, number | string]

  // Every read below resolves to `{ success: false }` on an HTTP error instead of throwing.
  // Reading `.data` off that gives `undefined`, and the destructuring/`.forms` access that
  // follows would crash the route into the error boundary rather than show "no encontrado".
  const pokemonRes = await PokemonService.getPokemonByDex(pokemonIndex)
  const pokemon = (pokemonRes.success ? pokemonRes.data : undefined) as Pokemon | undefined

  if (pokemonIndex === undefined) pokemonIndex = 0

  if (!pokemon?.forms) return <NotFound title={t("entrada_pokemon_not_found", { id: pokemonIndex })} />

  if (formIndex === undefined) {
    formIndex = 0
  } else if (!parseInt(formIndex + "")) {
    formIndex = pokemon.forms.findIndex((form) => form.name === formIndex)
    formIndex = formIndex === -1 ? 0 : formIndex
  } else {
    formIndex = parseInt(formIndex + "") - 1
  }

  if (!pokemon.forms[formIndex]) return <NotFound title={t("entrada_form_not_found", { id: formIndex })} />

  const formName = getFormName(pokemon, formIndex)
  // Independent reads: one round trip instead of several in a row.
  const [movesRes, spawnsRes, biomesRes, evoRes] = await Promise.all([
    PokemonService.getMoves(pokemonIndex, formIndex),
    PokemonService.getSpawns(getPokemonId(pokemon.name, formName)),
    PokemonService.getBiomesByPokemon(pokemon.name),
    PokemonService.getEvoTree(pokemonIndex),
  ])
  const biomes = biomesRes.success && Array.isArray(biomesRes.data) ? (biomesRes.data as string[]) : null
  const evolvesFrom = findEvolvesFrom(evoRes.success ? evoRes.data?.tree : undefined, pokemon.dex)
  const moves = movesRes.success ? movesRes.data : undefined
  const spawns = ((spawnsRes.success ? spawnsRes.data : undefined) ?? []) as SpawnInfo[]

  const type1 = (pokemon.forms[formIndex]?.types?.[0] ?? pokemon.forms[0]?.types?.[0]) as string
  const type2 = (pokemon.forms[formIndex]?.types?.[1] ?? pokemon.forms[0]?.types?.[1]) as string

  const behaviour = behaviourLine(pokemon.forms[formIndex].aggression ?? pokemon.forms[0]?.aggression)

  const genderProperties = pokemon.forms[formIndex].genderProperties as GenderProperties[]
  const palettes: GenderPalettes[] = (genderProperties ?? []).map((gender) => ({
    gender: gender.gender,
    palettes: gender.palettes.map((palette) => {
      const sprite = typeof palette.sprite === "object" ? palette.sprite.resource?.split(":")[1] : palette.sprite?.split(":")[1]
      return { name: palette.name, sprite }
    }),
  }))

  return (
    <EntryVariantProvider palettes={palettes} resetKey={`${pokemon.dex}:${formName}`}>
      <EntryHeader pokemon={pokemon} formIndex={formIndex} formName={formName}>
        <div className="flex w-full min-w-0 flex-col gap-12 px-4 pb-[3.75rem] pt-6 sm:px-7 sm:pt-7">
          <section id="info" className="scroll-mt-4">
            <SectionHead num="01" title={t("info_overview")} />
            <BasicInfo pokemon={pokemon} formIndex={formIndex} formName={formName} biomeCount={biomes ? biomes.filter(isVisibleBiome).length : null} evolvesFrom={evolvesFrom} />
          </section>

          <section id="spawns" className="scroll-mt-4">
            <SectionHead
              num="02"
              title={t("entrada_spawn_locations")}
              meta={
                <Gate dex={pokemon.dex} form={formName} facet="spawns" fallback={null}>
                  {`(${spawns?.length ?? 0})`}
                </Gate>
              }
              action={
                <Link href="/smartrotom/pokedex/localizacion" className="inline-flex items-center gap-1 text-xs text-pk-primary-300 hover:underline hover:underline-offset-4">
                  {t("entrada_view_biomes")} <ArrowRightIcon className="h-3 w-3" />
                </Link>
              }
            />
            <Gate dex={pokemon.dex} form={formName} facet="spawns">
              <p className="m-0 mb-3 text-[0.8125rem] text-pk-tx-2">
                {behaviour ? t("behaviour.line", { flee: behaviour.flee, ignore: behaviour.ignore, attack: behaviour.attack }) : t("behaviour.none")}
              </p>
              <SpawnTable spawns={spawns} />
            </Gate>
          </section>

          <section id="evo" className="scroll-mt-4">
            <SectionHead num="03" title={t("entrada_evolution_chain")} />
            <Gate dex={pokemon.dex} form={formName} facet="evolution">
              <EvoTree params={{ id: pokemon.dex.toString(), form: formName }} />
            </Gate>
          </section>

          <section id="breeding" className="scroll-mt-4">
            <SectionHead num="04" title={t("entrada_breeding")} />
            <Gate dex={pokemon.dex} form={formName} facet="breeding">
              <BreedingSection pokemon={pokemon} formIndex={formIndex} />
            </Gate>
          </section>

          <section id="stats" className="scroll-mt-4">
            <SectionHead num="05" title={t("entrada_base_stats")} sub={t("entrada_stats_sub")} />
            <Gate dex={pokemon.dex} form={formName} facet="stats">
              <StatsTable pokemon={pokemon} formIndex={formIndex} />
            </Gate>
          </section>

          <section id="effect" className="scroll-mt-4">
            <SectionHead num="06" title={t("entrada_type_effectiveness")} />
            <Gate dex={pokemon.dex} form={formName} facet="effectiveness">
              <TypeEffectivenessSection type1={type1} type2={type2} />
            </Gate>
          </section>

          <section id="moves" className="scroll-mt-4">
            <SectionHead num="07" title={t("entrada_moves")} />
            <Gate dex={pokemon.dex} form={formName} facet="moves">
              <UnifiedMovesTable pokemon={pokemon} formIndex={formIndex} moveData={moves} />
            </Gate>
          </section>

          <section id="variants" className="scroll-mt-4">
            <SectionHead num="08" title={t("entrada_variants_and_shiny")} />
            <Gate dex={pokemon.dex} form={formName} facet="variants">
              <PalettesSection pokemonIndex={pokemonIndex} formName={formName} />
            </Gate>
          </section>
        </div>
      </EntryHeader>
    </EntryVariantProvider>
  )
}
