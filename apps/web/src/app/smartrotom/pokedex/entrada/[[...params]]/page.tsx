import { EvoTree } from "./_components/EvoTree"
import { SpawnInfo } from "../../_types/spawnInfo"
import { GenderProperties, Pokemon } from "@/types/Pokemon"
import { StatsTable } from "./_components/StatsTable"
import { SpawnTable } from "./_components/SpawnTable"
import { EntryHeader } from "./_components/EntryHeader"
import { EntryHero } from "./_components/EntryHero"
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
  meta?: string
  sub?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-white/[0.08] pb-2.5">
      <h2 className="m-0 flex items-baseline gap-2.5 font-pk-display text-[1.125rem] font-bold tracking-tight text-pk-surface-50">
        <span className="font-pk-mono text-[0.6875rem] font-medium tracking-[0.12em] text-[var(--pk-accent-text,#fb923c)]">{num}</span>
        {title}
        {meta && <span className="font-pk-mono text-[0.75rem] font-normal text-pk-surface-500">{meta}</span>}
      </h2>
      {sub && <span className="text-[0.75rem] text-pk-surface-500">{sub}</span>}
      {action && <div className="ml-auto">{action}</div>}
    </div>
  )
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
  // next/prev only needs the dex: start it now so it overlaps the Pokémon lookup.
  const nextPrevPending = PokemonService.getNextPrev(pokemonIndex)
  const pokemonRes = await PokemonService.getPokemonByDex(pokemonIndex)
  const pokemon = (pokemonRes.success ? pokemonRes.data : undefined) as Pokemon | undefined

  if (pokemonIndex === undefined) pokemonIndex = 0

  if (!pokemon?.forms) return <h1 className="p-6 text-pk-surface-100">{t("entrada_pokemon_not_found", { id: pokemonIndex })}</h1>

  if (formIndex === undefined) {
    formIndex = 0
  } else if (!parseInt(formIndex + "")) {
    formIndex = pokemon.forms.findIndex((form) => form.name === formIndex)
    formIndex = formIndex === -1 ? 0 : formIndex
  } else {
    formIndex = parseInt(formIndex + "") - 1
  }

  if (!pokemon.forms[formIndex]) return <h1 className="p-6 text-pk-surface-100">{t("entrada_form_not_found", { id: formIndex })}</h1>

  const formName = getFormName(pokemon, formIndex)
  // Independent reads: one round trip instead of three in a row.
  const [nextPrevRes, movesRes, spawnsRes] = await Promise.all([
    nextPrevPending,
    PokemonService.getMoves(pokemonIndex, formIndex),
    PokemonService.getSpawns(getPokemonId(pokemon.name, formName)),
  ])
  const { next, prev } = (nextPrevRes.success ? nextPrevRes.data : undefined) ?? { next: null, prev: null }
  const moves = movesRes.success ? movesRes.data : undefined
  const spawns = ((spawnsRes.success ? spawnsRes.data : undefined) ?? []) as SpawnInfo[]

  const type1 = (pokemon.forms[formIndex]?.types?.[0] ?? pokemon.forms[0]?.types?.[0]) as string
  const type2 = (pokemon.forms[formIndex]?.types?.[1] ?? pokemon.forms[0]?.types?.[1]) as string

  const genderProperties = pokemon.forms[formIndex].genderProperties as GenderProperties[]
  const palettes: GenderPalettes[] = (genderProperties ?? []).map((gender) => ({
    gender: gender.gender,
    palettes: gender.palettes.map((palette) => {
      const sprite = typeof palette.sprite === "object" ? palette.sprite.resource?.split(":")[1] : palette.sprite?.split(":")[1]
      return { name: palette.name, sprite }
    }),
  }))

  return (
    <EntryHeader pokemon={pokemon} formName={formName} prev={prev} next={next}>
      <EntryVariantProvider key={`${pokemon.dex}:${formName}`} palettes={palettes}>
      <div className="flex w-full min-w-0 flex-col gap-12 px-4 pb-[3.75rem] pt-6 sm:px-7 sm:pt-7">
        <section id="info" className="scroll-mt-4">
          <SectionHead num="01" title={t("info_overview")} />
          {/* Viewer + appearance controls left (360px), description/data/abilities right; one column below 1100px. */}
          <div className="grid grid-cols-1 items-start gap-8 min-[1100px]:grid-cols-[360px_minmax(0,1fr)]">
            <EntryHero pokemon={pokemon} formIndex={formIndex} formName={formName} />
            <BasicInfo pokemon={pokemon} formIndex={formIndex} formName={formName} />
          </div>
        </section>

        <section id="evo" className="scroll-mt-4">
          <SectionHead num="02" title={t("entrada_evolution_chain")} />
          <EvoTree params={{ id: pokemon.dex.toString(), form: formName }} />
        </section>

        <section id="stats" className="scroll-mt-4">
          <SectionHead num="03" title={t("entrada_base_stats")} sub={t("entrada_stats_sub")} />
          <StatsTable pokemon={pokemon} formIndex={formIndex} />
        </section>

        <section id="effect" className="scroll-mt-4">
          <SectionHead num="04" title={t("entrada_type_effectiveness")} />
          <TypeEffectivenessSection type1={type1} type2={type2} />
        </section>

        <section id="spawns" className="scroll-mt-4">
          <SectionHead
            num="05"
            title={t("entrada_spawn_locations")}
            meta={`(${spawns?.length ?? 0})`}
            action={
              <Link href="/smartrotom/pokedex/localizacion" className="inline-flex items-center gap-1 text-xs text-pk-surface-400 transition-colors hover:text-pk-surface-50">
                {t("entrada_view_biomes")} <ArrowRightIcon className="h-3 w-3" />
              </Link>
            }
          />
          <SpawnTable spawns={spawns} />
        </section>

        <section id="moves" className="scroll-mt-4">
          <SectionHead num="06" title={t("entrada_moves")} />
          <UnifiedMovesTable pokemon={pokemon} formIndex={formIndex} moveData={moves} />
        </section>

        <section id="variants" className="scroll-mt-4">
          <SectionHead num="07" title={t("entrada_variants_and_shiny")} />
          <PalettesSection pokemonIndex={pokemonIndex} formName={formName} />
        </section>
      </div>
      </EntryVariantProvider>
    </EntryHeader>
  )
}
