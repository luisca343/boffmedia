"use client"
import { useState, useEffect, useMemo } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { SearchIcon, BookOpenIcon, BookmarkIcon, FilterIcon, FilterX } from "@boffmedia/ui"
import { PokedexStatus } from "../../../dexUtils"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { HubSidebar } from "../../../_components/HubSidebar"
import { TypeChip } from "../../../_components/ui"
import { useFavorites } from "../../../_hooks/useFavorites"
import { ALL_TYPES } from "../../../_utils/typeColors"

type ListPokemon = { dex: number; name: string; spriteUrl: string; generation?: number; forms?: { types?: (string | null)[] }[] }
type StatusFilter = "caught" | "seen" | "unseen"
const STATUS_FILTERS: StatusFilter[] = ["caught", "seen", "unseen"]

/**
 * Filters live in the query string so other pages can deep-link into them:
 * `?gen=3`, `?type=fire`, `?status=caught|seen|unseen`, and `?filters=open` to land
 * with the panel expanded (the Pokédex home's filter button). The URL is kept in
 * sync with `history.replaceState` — no navigation, no server round trip.
 */
function readFilters(params: URLSearchParams | null) {
  const gen = Number.parseInt(params?.get("gen") ?? "", 10)
  const type = params?.get("type")?.toLowerCase() ?? ""
  const status = params?.get("status") ?? ""
  return {
    gen: Number.isFinite(gen) && gen > 0 ? gen : null,
    type: ALL_TYPES.includes(type) ? type : null,
    status: (STATUS_FILTERS as string[]).includes(status) ? (status as StatusFilter) : null,
    open: params?.get("filters") === "open",
  }
}

export default function PokemonList() {
  const [pokemonList, setPokemonList] = useState<ListPokemon[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const [initial] = useState(() => readFilters(searchParams))
  const [gen, setGen] = useState<number | null>(initial.gen)
  const [type, setType] = useState<string | null>(initial.type)
  const [status, setStatus] = useState<StatusFilter | null>(initial.status)
  const [panelOpen, setPanelOpen] = useState(initial.open || Boolean(initial.gen || initial.type || initial.status))
  const favorites = useFavorites()
  // Favourites are `dex:form` keys; the list shows one tile per species, so any form counts.
  const favoriteDex = new Set(favorites.map((key) => Number(key.split(":")[0])))
  const t = useTranslations("pokedex")
  const { pokedexData, getPokemonStatus } = usePokedexData()
  const isSeen = (dex: number) => getPokemonStatus(dex, "base") !== PokedexStatus.UNSEEN

  // Species-level status (any form counts), the same rule the home's breakdown uses.
  const { caughtDex, seenDex } = useMemo(() => {
    const toDex = (keys?: string[]) => new Set((keys ?? []).map((key) => Number.parseInt(key.split(":")[0], 10)))
    return { caughtDex: toDex(pokedexData?.caughtPokemon), seenDex: toDex(pokedexData?.seenPokemon) }
  }, [pokedexData])
  const generations = useMemo(
    () => [...new Set(pokemonList.map((p) => Number(p.generation)).filter((g) => g > 0))].sort((a, b) => a - b),
    [pokemonList],
  )
  const activeFilters = [gen, type, status].filter((v) => v !== null).length

  useEffect(() => {
    const next = new URLSearchParams(window.location.search)
    const put = (key: string, value: string | null) => (value ? next.set(key, value) : next.delete(key))
    put("gen", gen === null ? null : String(gen))
    put("type", type)
    put("status", status)
    put("filters", panelOpen ? "open" : null)
    const qs = next.toString()
    const url = `${pathname ?? window.location.pathname}${qs ? `?${qs}` : ""}`
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", url)
  }, [gen, type, status, panelOpen, pathname])

  useEffect(() => {
    async function fetchPokemonList() {
      try {
        const res = await PokemonService.getPokemon()
        if (!res.success) {
          console.error("Failed to fetch Pokemon list:", res.message || res.error)
          return
        }
        const list = res.data as unknown as ListPokemon[]
        setPokemonList(Array.isArray(list) ? list : [])
      } catch (error) {
        console.error("Failed to fetch Pokemon list:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchPokemonList()
  }, [])

  const filteredPokemon = pokemonList.filter((pokemon) => {
    if (onlyFavorites && !favoriteDex.has(pokemon.dex)) return false
    if (gen !== null && Number(pokemon.generation) !== gen) return false
    if (type !== null && !(pokemon.forms?.[0]?.types ?? []).some((ty) => ty?.toLowerCase() === type)) return false
    if (status === "caught" && !caughtDex.has(pokemon.dex)) return false
    if (status === "seen" && (caughtDex.has(pokemon.dex) || !seenDex.has(pokemon.dex))) return false
    if (status === "unseen" && (caughtDex.has(pokemon.dex) || seenDex.has(pokemon.dex))) return false
    const name = isSeen(pokemon.dex) ? pokemon.name : "???"
    return (
      name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pokemon.dex.toString().includes(searchQuery) ||
      (name === "???" && searchQuery.toLowerCase().includes("???"))
    )
  })

  if (loading) {
    return (
      <div className="flex h-full">
        <HubSidebar />
        <main className="flex-1 flex items-center justify-center">
          <div className="flex items-center gap-3">
            <div className="animate-spin h-5 w-5 border-2 border-pk-primary-300 rounded-full border-t-transparent" />
            <div className="text-pk-surface-100 text-xl font-pk-display">{t("dexlist_loading")}</div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="flex h-full">
      <HubSidebar />
      <main className="flex-1 min-w-0 flex flex-col overflow-auto">
        <div className="p-6 pb-4 border-b border-white/[0.05]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-5 h-5 rounded bg-pk-primary-400/[0.12] text-pk-primary-300 grid place-items-center">
                  <BookOpenIcon className="w-3 h-3" />
                </span>
                <span className="font-pk-mono text-[0.65625rem] tracking-[0.12em] uppercase text-pk-surface-500">Pokédex</span>
              </div>
              <h1 className="font-pk-display font-bold text-[1.75rem] tracking-tight text-pk-surface-50">{t("dexlist_explore")}</h1>
              <p className="text-pk-surface-400 text-sm mt-1 max-w-[37.5rem]">
                {t("dexlist_registered", { count: pokemonList.length })}
              </p>
            </div>
            <div className="flex items-center gap-4 text-sm text-pk-surface-400 font-pk-mono">
              <span>
                {t("dexlist_total")}<b className="ml-1 text-pk-surface-100">{pokemonList.length}</b>
              </span>
              <span>
                {t("dexlist_results")}<b className="ml-1 text-pk-surface-100">{filteredPokemon.length}</b>
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 pb-0">
          <div className="flex items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pk-surface-500" />
            <input
              type="search"
              placeholder={t("dexlist_search_placeholder")}
              className="w-full bg-white/[0.03] border border-white/[0.07] rounded-[10px] py-2.5 pr-3 pl-9 text-[0.8125rem] text-pk-surface-50 outline-none placeholder:text-pk-surface-500 focus:border-pk-primary-400/50 focus:shadow-[0_0_0_3px_rgba(249,115,22,0.12)] transition-colors"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            aria-pressed={onlyFavorites}
            title={t("dexlist_favorites_filter")}
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`dex-focus flex shrink-0 items-center gap-1.5 rounded-[10px] border px-3 py-2.5 text-[0.8125rem] transition-colors ${
              onlyFavorites
                ? "border-pk-primary-400/50 bg-pk-primary-400/[0.12] text-pk-primary-300"
                : "border-white/[0.07] bg-white/[0.03] text-pk-surface-400 hover:text-pk-surface-100"
            }`}
          >
            <BookmarkIcon className="h-4 w-4" />
            {t("dexlist_favorites")}
          </button>
          <button
            type="button"
            aria-expanded={panelOpen}
            aria-controls="dex-list-filters"
            onClick={() => setPanelOpen((v) => !v)}
            className={`dex-focus flex shrink-0 items-center gap-1.5 rounded-[10px] border px-3 py-2.5 text-[0.8125rem] transition-colors ${
              panelOpen || activeFilters > 0
                ? "border-pk-primary-400/50 bg-pk-primary-400/[0.12] text-pk-primary-300"
                : "border-white/[0.07] bg-white/[0.03] text-pk-surface-400 hover:text-pk-surface-100"
            }`}
          >
            <FilterIcon className="h-4 w-4" />
            {t("dexlist_filters")}
            {activeFilters > 0 && (
              <span className="grid h-4 min-w-4 place-items-center rounded-full bg-pk-primary-400 px-1 font-pk-mono text-[0.625rem] font-bold text-[#0b111c]">
                {activeFilters}
              </span>
            )}
          </button>
          </div>
          {panelOpen && (
            <div
              id="dex-list-filters"
              role="region"
              aria-label={t("dexlist_filters")}
              className="mt-3 flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
            >
              <FilterRow label={t("dexlist_filter_gen")}>
                <FilterChip pressed={gen === null} onClick={() => setGen(null)}>
                  {t("dexlist_filter_all_gens")}
                </FilterChip>
                {generations.map((g) => (
                  <FilterChip key={g} pressed={gen === g} onClick={() => setGen(gen === g ? null : g)}>
                    {t("home.collection.genLabel", { gen: g })}
                  </FilterChip>
                ))}
              </FilterRow>
              <FilterRow label={t("dexlist_filter_status")}>
                <FilterChip pressed={status === null} onClick={() => setStatus(null)}>
                  {t("dexlist_filter_all")}
                </FilterChip>
                {STATUS_FILTERS.map((s) => (
                  <FilterChip key={s} pressed={status === s} onClick={() => setStatus(status === s ? null : s)}>
                    {s === "caught" ? t("progress_captured") : s === "seen" ? t("progress_seen") : t("dexlist_filter_unseen")}
                  </FilterChip>
                ))}
              </FilterRow>
              <FilterRow label={t("dexlist_filter_type")}>
                <FilterChip pressed={type === null} onClick={() => setType(null)}>
                  {t("dexlist_filter_all")}
                </FilterChip>
                {ALL_TYPES.map((ty) => (
                  <button
                    key={ty}
                    type="button"
                    aria-pressed={type === ty}
                    onClick={() => setType(type === ty ? null : ty)}
                    className={`dex-focus rounded-[6px] transition-[opacity,filter,transform] ${
                      type === null || type === ty ? "opacity-100" : "opacity-45 saturate-50 hover:opacity-80"
                    } ${type === ty ? "scale-105" : ""}`}
                  >
                    <TypeChip type={ty} size="md" />
                  </button>
                ))}
              </FilterRow>
              {activeFilters > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setGen(null)
                    setType(null)
                    setStatus(null)
                  }}
                  className="dex-focus inline-flex items-center gap-1.5 self-start rounded-lg px-2 py-1 text-xs text-pk-surface-400 transition-colors hover:text-pk-surface-100"
                >
                  <FilterX className="h-3.5 w-3.5" />
                  {t("dexlist_filters_clear")}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="p-6">
          {filteredPokemon.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2.5">
              {filteredPokemon.map((pokemon) => {
                const seen = isSeen(pokemon.dex)
                return (
                  <Link href={`/smartrotom/pokedex/entrada/${pokemon.dex}`} key={pokemon.dex} className="block">
                    <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3 hover:bg-white/[0.04] hover:border-pk-primary-400/20 transition-all flex flex-col items-center group">
                      <PokemonSprite
                        id={pokemon.dex}
                        form="base"
                        palette="none"
                        width={72}
                        height={72}
                        hide={true}
                        url={pokemon.spriteUrl}
                        className="group-hover:-translate-y-0.5 transition-transform"
                      />
                      <div className="text-center mt-1.5 w-full">
                        <div className="font-pk-mono text-[0.625rem] text-pk-surface-500">#{pokemon.dex.toString().padStart(3, "0")}</div>
                        <div className="text-pk-surface-100 text-xs font-medium truncate w-full">
                          {seen ? t(`pixelmon_${pokemon.name.toLowerCase()}`) || pokemon.name : "???"}
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          ) : (
            <div className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-8 text-center">
              {onlyFavorites && favoriteDex.size === 0 ? (
                <>
                  <p className="text-pk-surface-100 text-sm font-medium">{t("dexlist_favorites_empty")}</p>
                  <p className="text-pk-surface-400 text-sm mt-1">{t("dexlist_favorites_empty_hint")}</p>
                </>
              ) : (
                <p className="text-pk-surface-400 text-sm">{t("dexlist_no_results")}</p>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
      <span className="w-24 shrink-0 pt-1 font-pk-mono text-[0.625rem] uppercase tracking-[0.12em] text-pk-surface-500">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

function FilterChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`dex-focus rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
        pressed
          ? "border-pk-primary-400/50 bg-pk-primary-400/[0.14] text-pk-primary-200"
          : "border-white/[0.07] bg-white/[0.03] text-pk-surface-300 hover:text-pk-surface-100"
      }`}
    >
      {children}
    </button>
  )
}
