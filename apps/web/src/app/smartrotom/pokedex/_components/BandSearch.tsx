"use client"

import { forwardRef, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { TypeChips, StatusPill, Input } from "./ui"
import { PokedexArtImage as ArtImage, PokedexImageFallback as ImageFallback } from "./PokedexArtImage"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../dexUtils"
import { getSpriteUrl } from "@/utils/spriteUtils"
import { useCatalogue } from "../_hooks/useCatalogue"

const OPTION_ID = (dex: number) => `pk-search-option-${dex}`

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
          className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-2 rounded-[7px] border border-pk-band-ink/40 px-2 text-[13.5px] font-semibold text-pk-band-ink hover:bg-pk-band-ink/10 pk-compact:px-0"
        >
          <SearchGlyph />
          <span className="pk-compact:hidden">{t("band.search")}</span>
          <kbd className="rounded border border-pk-band-ink/40 px-1 font-pk-mono text-[11px] leading-4 pk-compact:hidden">/</kbd>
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

function SearchPalette({ onClose }: { onClose: () => void }) {
  const t = useTranslations("pokedex")
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const allPokemon = useCatalogue()
  const { getPokemonStatus } = usePokedexData()

  const results = useMemo(() => {
    if (query.trim().length < 2) return []
    const term = query.toLowerCase()
    return allPokemon.filter((p) => p.name.toLowerCase().includes(term) || String(p.dex).includes(term)).slice(0, 7)
  }, [query, allPokemon])

  const activeResult = results[active]
  const go = (dex: number) => {
    router.push(`/smartrotom/pokedex/entrada/${dex}`)
    onClose()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (activeResult) go(activeResult.dex)
    }
  }

  return (
    <ModalShell
      scope="pk-app font-pk text-pk-tx-1"
      label={t("search.dialogLabel")}
      onClose={onClose}
      scrimClassName="z-50 flex items-start justify-center bg-black/60 px-3 pt-[10vh]"
      className="w-full max-w-[560px] rounded-xl border border-pk-ln-2 bg-pk-gr-2 p-3"
    >
      <Input
        type="search"
        size="lg"
        icon={<SearchGlyph />}
        placeholder={t("topbar_search_placeholder")}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        aria-label={t("topbar_search_aria")}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={results.length > 0}
        aria-controls="pk-search-results"
        aria-activedescendant={activeResult ? OPTION_ID(activeResult.dex) : undefined}
      />
      {results.length > 0 && (
        <>
          <div id="pk-search-results" role="listbox" aria-label={t("topbar_search_aria")} className="mt-2 max-h-[min(23.75rem,50vh)] overflow-y-auto">
            {results.map((p, i) => {
              const status = getPokemonStatus(p.dex, "base")
              const statusKey =
                status === PokedexStatus.CAUGHT ? "caught" : status === PokedexStatus.SEEN ? "seen" : status === PokedexStatus.SHINY ? "shiny" : "unknown"
              return (
                <div
                  key={p.dex}
                  id={OPTION_ID(p.dex)}
                  role="option"
                  aria-selected={i === active}
                  ref={(el) => {
                    if (el && i === active) el.scrollIntoView({ block: "nearest" })
                  }}
                  className={`flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-left ${
                    i === active ? "bg-pk-gr-3 shadow-[inset_3px_0_0_#fb923c]" : "hover:bg-pk-gr-3"
                  }`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    go(p.dex)
                  }}
                >
                  <span className="w-10 font-pk-mono text-xs text-pk-tx-3">#{String(p.dex).padStart(3, "0")}</span>
                  <ArtImage
                    src={getSpriteUrl({ id: p.dex, form: "base", palette: "none" })}
                    alt=""
                    width={36}
                    height={36}
                    fit="contain"
                    style={{ imageRendering: "pixelated" }}
                    fallback={
                      <ImageFallback kind="pokemon" alt="" style={{ width: 36, height: 36 }} className="border-0 bg-transparent text-pk-tx-3" iconSize={16} />
                    }
                  />
                  <span className="flex-1 text-sm text-pk-tx-1">{p.name}</span>
                  <TypeChips types={p.forms?.[0]?.types ?? []} size="sm" showLabel={false} className="flex" />
                  <StatusPill status={statusKey} size="sm" showLabel={false} />
                </div>
              )
            })}
          </div>
          <div className="mt-2 flex justify-between border-t border-pk-ln-1 px-1 pt-2 text-xs text-pk-tx-3">
            <span>
              ↑↓ {t("topbar_navigate")} · ↵ {t("topbar_open")}
            </span>
            <span>
              {results.length} {results.length === 1 ? t("topbar_result_one") : t("topbar_result_other")}
            </span>
          </div>
        </>
      )}
    </ModalShell>
  )
}
