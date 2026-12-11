"use client"

import { forwardRef, useCallback, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { TypeChips, StatusPill } from "./ui"
import { DexCombobox } from "./DexCombobox"
import { PokedexArtImage as ArtImage, PokedexImageFallback as ImageFallback } from "./PokedexArtImage"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../dexUtils"
import { getSpriteUrl } from "@/utils/spriteUtils"
import { useCatalogue } from "../_hooks/useCatalogue"
import { useGetAllMoves } from "@/hooks/pokemon/useGetAllMoves"
import { useGetAllAbilities } from "@/hooks/pokemon/useGetAllAbilities"
import { getTranslatedMoveName } from "@/utils/pokemonTranslations"

/**
 * The search entry of the band: a button that opens the Buscar palette (name or number, seven
 * results, arrows, Enter, Esc). The band owns `open` so `/` and Ctrl/Cmd+K can open it; Esc gives
 * focus back to the button. `keysOn` only decides what `aria-keyshortcuts` promises.
 */
export const BandSearch = forwardRef<HTMLButtonElement, { open: boolean; onOpenChange: (open: boolean) => void; keysOn: boolean }>(
  function BandSearch({ open, onOpenChange, keysOn }, ref) {
    const t = useTranslations("pokedex")
    const button = useRef<HTMLButtonElement | null>(null)
    const wasOpen = useRef(false)

    // The shell restores focus to whatever was focused when it opened, which is the page when `/`
    // opened it. The button is the one place the player expects to land, so it gets focus back.
    useEffect(() => {
      if (wasOpen.current && !open) button.current?.focus()
      wasOpen.current = open
    }, [open])

    return (
      <>
        <button
          ref={(node) => {
            button.current = node
            if (typeof ref === "function") ref(node)
            else if (ref) ref.current = node
          }}
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label={t("band.search")}
          aria-haspopup="dialog"
          aria-keyshortcuts={keysOn ? "/ Control+K" : "Control+K"}
          title={t("band.searchTitle")}
          className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-2 rounded-[7px] border border-pk-band-ink/40 px-2 text-[13.5px] font-semibold text-pk-band-ink hover:bg-pk-band-ink/10 pk-compact:px-0 pk-tiny:min-w-7"
        >
          <SearchGlyph />
          <span className="pk-compact:hidden">{t("band.search")}</span>
          <kbd className="rounded border border-pk-band-ink/40 px-1 font-pk-mono text-[12px] leading-4 pk-compact:hidden">/</kbd>
        </button>
        {open && <SearchPalette onClose={() => onOpenChange(false)} />}
      </>
    )
  },
)

function SearchGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

type Hit =
  | { kind: "pokemon"; key: string; dex: number; name: string; types: string[] }
  | { kind: "move"; key: string; title: string }
  | { kind: "ability"; key: string; title: string }

const MAX = { pokemon: 5, move: 3, ability: 3 }

function SearchPalette({ onClose }: { onClose: () => void }) {
  const t = useTranslations("pokedex")
  const router = useRouter()
  const allPokemon = useCatalogue()
  const { moves, error: movesError, refetch: refetchMoves } = useGetAllMoves()
  const { abilities, error: abilitiesError, refetch: refetchAbilities } = useGetAllAbilities()
  const { getPokemonStatus } = usePokedexData()

  const search = useCallback(
    (query: string): Hit[] => {
      const term = query.toLowerCase()
      const pokemon: Hit[] = allPokemon
        .filter((p) => p.name.toLowerCase().includes(term) || String(p.dex).includes(term))
        .slice(0, MAX.pokemon)
        .map((p) => ({ kind: "pokemon", key: `p${p.dex}`, dex: p.dex, name: p.name, types: (p.forms?.[0]?.types ?? []) as string[] }))
      const ranked = <T extends { title: string; key: string }>(list: T[]) =>
        list
          .filter((x) => x.title.toLowerCase().includes(term) || x.key.toLowerCase().includes(term))
          .sort((x, y) => Number(y.title.toLowerCase().startsWith(term)) - Number(x.title.toLowerCase().startsWith(term)))
      const moveHits: Hit[] = ranked((moves ?? []).map((m) => ({ key: m.name, title: getTranslatedMoveName(m.name, t) })))
        .slice(0, MAX.move)
        .map((m) => ({ kind: "move", key: m.key, title: m.title }))
      const abilityHits: Hit[] = ranked(
        (abilities ?? []).map((a) => {
          const k = `ability_${a.name.replace(/\s+/g, "")}`
          return { key: a.name, title: t.has(k) ? t(k) : a.name }
        }),
      )
        .slice(0, MAX.ability)
        .map((a) => ({ kind: "ability", key: a.key, title: a.title }))
      return [...pokemon, ...moveHits, ...abilityHits]
    },
    [allPokemon, moves, abilities, t],
  )

  const go = (hit: Hit) => {
    router.push(
      hit.kind === "pokemon"
        ? `/smartrotom/pokedex/entrada/${hit.dex}`
        : hit.kind === "move"
          ? `/smartrotom/pokedex/movimientos/${encodeURIComponent(hit.key)}`
          : `/smartrotom/pokedex/habilidades/${encodeURIComponent(hit.key)}`,
    )
    onClose()
  }

  return (
    <ModalShell
      scope="pk-app font-pk text-pk-tx-1"
      label={t("search.dialogLabel")}
      onClose={onClose}
      scrimClassName="z-50 flex items-start justify-center bg-black/60 px-3 pt-[10vh]"
      className="w-full max-w-[560px] rounded-xl border border-pk-ln-2 bg-pk-gr-2 p-3"
    >
      <DexCombobox<Hit>
        label={t("topbar_search_aria")}
        placeholder={t("topbar_search_placeholder")}
        size="lg"
        icon={<SearchGlyph />}
        search={search}
        getKey={(h) => `${h.kind}:${h.key}`}
        onSelect={go}
        status={allPokemon.length === 0 ? "loading" : movesError || abilitiesError ? "error" : "ready"}
        onRetry={() => {
          void refetchMoves()
          void refetchAbilities()
        }}
        loadingText={t("search.loading")}
        emptyText={t("search.empty")}
        errorText={t("search.error")}
        retryLabel={t("search.retry")}
        renderOption={(hit) =>
          hit.kind === "pokemon" ? <PokemonRow dex={hit.dex} name={hit.name} types={hit.types} status={getPokemonStatus(hit.dex, "base")} /> : (
            <>
              <span className="flex-1 text-sm text-pk-tx-1">{hit.title}</span>
              <span className="rounded border border-pk-ln-2 px-1.5 py-px text-xs text-pk-tx-2">{t(`search.kind.${hit.kind}`)}</span>
            </>
          )
        }
        footer={(count, shown) => (
          <div className="mt-2 flex justify-between border-t border-pk-ln-1 px-1 pt-2 text-xs text-pk-tx-3">
            <span>
              ↑↓ {t("topbar_navigate")} · ↵ {t("topbar_open")}
            </span>
            <span>
              {shown < count ? t("topbar_resultOf", { shown, count }) : t("topbar_result", { count })}
            </span>
          </div>
        )}
      />
    </ModalShell>
  )
}

function PokemonRow({ dex, name, types, status }: { dex: number; name: string; types: string[]; status: PokedexStatus }) {
  const statusKey = status === PokedexStatus.CAUGHT ? "caught" : status === PokedexStatus.SEEN ? "seen" : status === PokedexStatus.SHINY ? "shiny" : "unknown"
  return (
    <>
      <span className="w-10 font-pk-mono text-xs text-pk-tx-3">#{String(dex).padStart(3, "0")}</span>
      <ArtImage
        src={getSpriteUrl({ id: dex, form: "base", palette: "none" })}
        alt=""
        width={36}
        height={36}
        fit="contain"
        style={{ imageRendering: "pixelated" }}
        fallback={<ImageFallback kind="pokemon" alt="" style={{ width: 36, height: 36 }} className="border-0 bg-transparent text-pk-tx-3" iconSize={16} />}
      />
      <span className="flex-1 text-sm text-pk-tx-1">{name}</span>
      <TypeChips types={types} size="sm" showLabel={false} className="flex" />
      <StatusPill status={statusKey} size="sm" showDot={false} />
    </>
  )
}
