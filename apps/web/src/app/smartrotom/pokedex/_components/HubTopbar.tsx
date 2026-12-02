"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { SearchIcon, ZapIcon, FilterIcon, RefreshCwIcon } from "@boffmedia/ui"
import { TypeChip, StatusPill } from "./ui"
import { PokedexArtImage as ArtImage, PokedexImageFallback as ImageFallback } from "./PokedexArtImage"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../dexUtils"
import { getSpriteUrl } from "@/utils/spriteUtils"
import { useCatalogue } from "../_hooks/useCatalogue"

/**
 * Home top bar: the search palette (⌘K), refresh, "Surprise me" (a random species
 * the player has not caught yet) and a shortcut to the list with its filters open.
 */
export function HubTopbar({ onRefresh }: { onRefresh?: () => void }) {
  const t = useTranslations("pokedex")
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const [zap, setZap] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  // Below `sm` the full placeholder is clipped; the long one is the SSR/first-paint
  // default and the short one swaps in after mount, so hydration always matches.
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639.98px)")
    const sync = () => setCompact(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])
  const allPokemon = useCatalogue()
  const { pokedexData, getPokemonStatus, refetch, isLoading } = usePokedexData()

  // Species with no caught form, excluding entries the game can never register.
  const uncaught = useMemo(() => {
    if (!pokedexData || !allPokemon.length) return null
    const caught = new Set(pokedexData.caughtPokemon.map((key) => Number.parseInt(key.split(":")[0], 10)))
    return allPokemon.filter((p) => !caught.has(p.dex) && !((p.forms?.[0]?.tags ?? []) as string[]).includes("undexable"))
  }, [pokedexData, allPokemon])
  const surpriseHint = !pokedexData
    ? t("home.topbar.surpriseSignedOut")
    : uncaught === null
      ? t("home.topbar.surpriseLoading")
      : uncaught.length === 0
        ? t("home.topbar.surpriseDone")
        : t("home.topbar.surprise")
  const surpriseDisabled = !uncaught?.length
  const surprise = () => {
    if (!uncaught?.length) return
    const pick = uncaught[Math.floor(Math.random() * uncaught.length)]
    setZap((n) => n + 1)
    router.push(`/smartrotom/pokedex/entrada/${pick.dex}`)
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [])

  const results = useMemo(() => {
    if (query.trim().length < 2) return []
    const term = query.toLowerCase()
    return allPokemon
      .filter((p) => p.name.toLowerCase().includes(term) || String(p.dex).includes(term))
      .slice(0, 7)
  }, [query, allPokemon])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      const r = results[active]
      if (r) {
        router.push(`/smartrotom/pokedex/entrada/${r.dex}`)
        setOpen(false)
        setQuery("")
      }
    } else if (e.key === "Escape") {
      inputRef.current?.blur()
      setOpen(false)
    }
  }

  return (
    <div className="flex items-center gap-3 justify-between">
      <div className="relative flex-1 max-w-[33.75rem]">
        <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[1.0625rem] h-[1.0625rem] text-pk-surface-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="search"
          className="w-full bg-white/[0.04] border border-white/[0.08] rounded-[10px] py-[0.6875rem] pr-3 pl-[2.625rem] text-sm text-pk-surface-50 font-pk outline-none placeholder:text-pk-surface-400 focus:border-[color:var(--dx-line)] focus:bg-white/[0.06] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--dx-a)_18%,transparent)] transition-[border-color,background-color,box-shadow]"
          placeholder={compact ? t("topbar_search_placeholder_short") : t("topbar_search_placeholder")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          aria-label={t("topbar_search_aria")}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && results.length > 0}
          aria-controls="pk-search-results"
        />
        {/* Hidden below sm: at 375 wide it would sit on the placeholder. */}
        {query.length === 0 && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden gap-1 pointer-events-none sm:flex">
            <kbd className="font-pk-mono text-xs px-1.5 py-0.5 bg-white/[0.06] border border-white/[0.1] border-b-2 rounded text-pk-surface-300">⌘</kbd>
            <kbd className="font-pk-mono text-xs px-1.5 py-0.5 bg-white/[0.06] border border-white/[0.1] border-b-2 rounded text-pk-surface-300">K</kbd>
          </div>
        )}
        {open && results.length > 0 && (
          <div id="pk-search-results" className="absolute top-[calc(100%_+_6px)] left-0 right-0 bg-pk-surface-900 border border-white/[0.08] rounded-xl p-1.5 max-h-[23.75rem] overflow-y-auto shadow-pk-elevated z-20 animate-pk-drop-in motion-reduce:animate-none">
            {results.map((p, i) => {
              const spriteUrl = getSpriteUrl({ id: p.dex, form: "base", palette: "none" })
              const status = getPokemonStatus(p.dex, "base")
              const statusKey =
                status === PokedexStatus.CAUGHT
                  ? "caught"
                  : status === PokedexStatus.SEEN
                    ? "seen"
                    : status === PokedexStatus.SHINY
                      ? "shiny"
                      : "unknown"
              return (
                <button
                  key={p.dex}
                  className={`flex items-center gap-3 w-full px-2.5 py-2 rounded-lg text-left transition-colors ${
                    i === active ? "bg-pk-primary-400/10" : "hover:bg-white/[0.03]"
                  }`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    router.push(`/smartrotom/pokedex/entrada/${p.dex}`)
                    setOpen(false)
                    setQuery("")
                  }}
                >
                  <span className="font-pk-mono text-xs text-pk-surface-400 w-10">
                    #{String(p.dex).padStart(3, "0")}
                  </span>
                  <ArtImage
                    src={spriteUrl}
                    alt={p.name}
                    width={36}
                    height={36}
                    fit="contain"
                    style={{ imageRendering: "pixelated" }}
                    fallback={
                      <ImageFallback
                        kind="pokemon"
                        alt={p.name}
                        style={{ width: 36, height: 36 }}
                        className="border-0 bg-transparent text-pk-surface-500"
                        iconSize={16}
                      />
                    }
                  />
                  <span className="text-sm text-pk-surface-100 flex-1">{p.name}</span>
                  <span className="flex gap-1">
                    {p.forms?.[0]?.types?.map((type: string) => (
                      <TypeChip key={type} type={type} size="sm" showLabel={false} />
                    ))}
                  </span>
                  <StatusPill status={statusKey} size="sm" showLabel={false} />
                </button>
              )
            })}
            <div className="flex justify-between px-3 py-2 border-t border-white/[0.05] text-xs text-pk-surface-400">
              <span>↑↓ {t("topbar_navigate")} · ↵ {t("topbar_open")}</span>
              <span>
                {results.length} {results.length === 1 ? t("topbar_result_one") : t("topbar_result_other")}
              </span>
            </div>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        {/* The dex cache lives minutes, not seconds (see POKEDEX_TTL_MS) — this is the
            manual escape hatch for someone who wants fresher data right now, since there
            is no server push to invalidate it for them. */}
        <button
          type="button"
          onClick={() => {
            void refetch()
            onRefresh?.()
          }}
          disabled={isLoading}
          aria-label={t("topbar_refresh_aria")}
          title={t("topbar_refresh_aria")}
          className="dex-icon-btn dex-focus disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCwIcon className={`w-4 h-4 ${isLoading ? "animate-spin motion-reduce:animate-none" : ""}`} />
        </button>
        <button
          type="button"
          onClick={surprise}
          aria-disabled={surpriseDisabled}
          aria-label={surpriseHint}
          title={surpriseHint}
          className="dex-icon-btn dex-focus"
        >
          <span key={zap} className={zap ? "dex-pop inline-grid" : "inline-grid"}>
            <ZapIcon className="w-4 h-4" />
          </span>
        </button>
        <Link
          href="/smartrotom/pokedex/entrada?filters=open"
          aria-label={t("home.topbar.filter")}
          title={t("home.topbar.filter")}
          className="dex-icon-btn dex-focus"
        >
          <FilterIcon className="w-4 h-4" />
        </Link>
      </div>
    </div>
  )
}
