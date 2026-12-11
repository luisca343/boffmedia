"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../dexUtils"
import { useLiveReading } from "../_hooks/LiveReading"
import { useFavoriteKeys } from "../_hooks/useFavorites"
import { consultaHref, useConsultaTab } from "../_hooks/useConsultaTab"
import { useShortcuts } from "../_hooks/useShortcuts"
import { spawnLabel } from "../_utils/spawnRarity"
import { isWide, readoutPick } from "../_utils/inicio"
import type { PossibleSpawn } from "./PossibleSpawns"
import { DexBrand, type EyesState } from "./DexBrand"
import { BandSearch } from "./BandSearch"
import { KeysPopover, type KeysScreen } from "./KeysPopover"
import { LookPicker } from "./LookPicker"

const BASE = "/smartrotom/pokedex"

type KeyId = "inicio" | "pokemon" | "habitats" | "consulta" | "progreso"

const under = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`)

/** Which key the current route lights: by route family, so a detail page keeps its section lit. */
function litKey(pathname: string): KeyId | null {
  if (pathname === BASE || pathname === `${BASE}/spawns`) return "inicio"
  if (under(pathname, `${BASE}/entrada`) || under(pathname, `${BASE}/comparar`)) return "pokemon"
  if (under(pathname, `${BASE}/localizacion`)) return "habitats"
  if (["tipos", "movimientos", "habilidades"].some((tab) => under(pathname, `${BASE}/${tab}`))) return "consulta"
  if (under(pathname, `${BASE}/mi-pokedex`)) return "progreso"
  return null
}

const KEY_IDS: readonly KeyId[] = ["inicio", "pokemon", "habitats", "consulta", "progreso"]

const ICON_PROPS = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const

const ICONS: Record<KeyId, ReactNode> = {
  inicio: (
    <svg {...ICON_PROPS}>
      <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />
    </svg>
  ),
  pokemon: (
    <svg {...ICON_PROPS}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M9 3v18" />
    </svg>
  ),
  habitats: (
    <svg {...ICON_PROPS}>
      <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  ),
  consulta: (
    <svg {...ICON_PROPS}>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" />
      <path d="M12 6.5v13" />
    </svg>
  ),
  progreso: (
    <svg {...ICON_PROPS}>
      <path d="M6 20v-7M12 20V5M18 20v-10M3 20h18" />
    </svg>
  ),
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)
}

/**
 * The readout's slot: it takes whatever room the keys and the tools leave, and the text is shown whole
 * or not at all. When the text does not fit it goes transparent (still in the page, still a live
 * status for a screen reader, never an ellipsis); the slot keeps its size so nothing around it moves.
 */
function ReadoutSlot({ children }: { children: (fits: boolean) => ReactNode }) {
  const slot = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [fits, setFits] = useState(true)
  const measure = useCallback(() => {
    const box = slot.current
    const inner = text.current
    if (box && inner) setFits(inner.getBoundingClientRect().width <= box.clientWidth + 0.5)
  }, [])
  useLayoutEffect(measure)
  useEffect(() => {
    const observer = new ResizeObserver(measure)
    if (slot.current) observer.observe(slot.current)
    if (text.current) observer.observe(text.current)
    return () => observer.disconnect()
  }, [measure])
  return (
    <div ref={slot} role="status" className="flex min-w-0 flex-1 items-center justify-end overflow-hidden whitespace-nowrap text-[13px] font-medium">
      <span ref={text} className={`inline-flex items-center ${fits ? "" : "opacity-0"}`}>
        {children(fits)}
      </span>
    </div>
  )
}

/**
 * The orange band: the eyes and the name, five numbered keys, the readout of the reading, and the
 * band's own tools (refresh, Buscar, Teclas). One window listener serves 1-5, `/`, `?` and
 * Ctrl/Cmd+K; the single-key ones stop when the «Atajos de una tecla» switch is off.
 */
export function PokedexBand() {
  const t = useTranslations("pokedex")
  const router = useRouter()
  const pathname = usePathname()
  const reading = useLiveReading()
  const { pokedexData, getPokemonStatus, refetch, isLoading: dexLoading } = usePokedexData()
  const followedKeys = useFavoriteKeys()
  const [consultaTab] = useConsultaTab()
  const [shortcutsOn] = useShortcuts()
  const [searchOpen, setSearchOpen] = useState(false)
  const [keysOpen, setKeysOpen] = useState(false)
  const [blinking, setBlinking] = useState(false)

  const lit = litKey(pathname)
  const onInicio = pathname === BASE
  const hrefs: Record<KeyId, string> = useMemo(
    () => ({
      inicio: BASE,
      pokemon: `${BASE}/entrada`,
      habitats: `${BASE}/localizacion`,
      consulta: consultaHref(consultaTab),
      progreso: `${BASE}/mi-pokedex`,
    }),
    [consultaTab],
  )

  // ---- The reading: what the eyes and the readout say --------------------------------------
  const { feed, stale, lost, changedAt } = reading
  const sample = feed.state === "ready" && feed.sample
  const signalLost = lost || stale
  const liveSpawns: PossibleSpawn[] = useMemo(() => (feed.state === "ready" && !feed.sample ? feed.spawns : []), [feed])
  const wide = useMemo(() => isWide(liveSpawns, followedKeys), [liveSpawns, followedKeys])

  // One blink of 120 ms when the set of signals changes. The value present at mount is not a change.
  const seenChange = useRef(changedAt)
  useEffect(() => {
    if (changedAt === null || changedAt === seenChange.current) return
    seenChange.current = changedAt
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    setBlinking(true)
    const timer = window.setTimeout(() => setBlinking(false), 120)
    return () => window.clearTimeout(timer)
  }, [changedAt])

  const eyes: EyesState = signalLost ? "shut" : blinking ? "blink" : wide ? "wide" : "normal"

  // The Pokémon the readout names: the one the board puts first (a followed one leads). An unseen one
  // is said by its number, never by its name.
  const near = useMemo(() => {
    const spawn = readoutPick(liveSpawns, followedKeys)
    if (!spawn) return null
    const unseen = Boolean(pokedexData) && getPokemonStatus(spawn.dex, spawn.form || "base") === PokedexStatus.UNSEEN
    return unseen ? t("voice.unseenName", { no: String(spawn.dex).padStart(4, "0") }) : spawnLabel(t, spawn, false)
  }, [liveSpawns, followedKeys, pokedexData, getPokemonStatus, t])

  // ---- Keyboard ----------------------------------------------------------------------------
  const consultaHrefNow = hrefs.consulta
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const modalOpen = Boolean(document.querySelector("[aria-modal='true']"))
      // Ctrl/Cmd+K is not a single-key shortcut: it works while typing and is never switched off.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        if (modalOpen) return
        e.preventDefault()
        setKeysOpen(false)
        setSearchOpen(true)
        return
      }
      if (!shortcutsOn || e.ctrlKey || e.metaKey || e.altKey || modalOpen || isTypingTarget(e.target)) return
      if (e.key === "/") {
        e.preventDefault()
        setKeysOpen(false)
        setSearchOpen(true)
      } else if (e.key === "?") {
        e.preventDefault()
        setKeysOpen((open) => !open)
      } else if (e.key >= "1" && e.key <= "5" && !e.shiftKey) {
        const id = KEY_IDS[Number(e.key) - 1]
        const href = id === "consulta" ? consultaHrefNow : hrefs[id]
        e.preventDefault()
        setKeysOpen(false)
        if (href !== pathname) router.push(href)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [shortcutsOn, hrefs, consultaHrefNow, pathname, router])

  const busy = reading.busy || dexLoading
  const refresh = useCallback(() => {
    if (busy) return
    void refetch()
    void reading.refresh()
  }, [busy, refetch, reading])

  const keysScreen: KeysScreen = lit === "inicio" ? "inicio" : lit === "consulta" ? "consulta" : lit === "pokemon" && !under(pathname, `${BASE}/comparar`) ? "pokemon" : lit === "habitats" ? "habitats" : lit === "progreso" ? "progreso" : "other"
  const where = lit ? t(`band.key.${lit}`) : t("home.masthead.title")

  return (
    <header className="pk-band flex h-12 shrink-0 items-center gap-3 bg-pk-band px-3 text-pk-band-ink pk-compact:h-10 pk-compact:gap-2 pk-phone:gap-1.5 pk-phone:px-2">
      <DexBrand eyes={eyes} />
      <nav aria-label={t("band.navLabel")} className="flex shrink-0 items-center gap-0.5 pk-tiny:gap-0">
        {KEY_IDS.map((id, i) => {
          const isLit = lit === id
          const label = t(`band.key.${id}`)
          return (
            <Link
              key={id}
              href={hrefs[id]}
              aria-current={isLit ? "page" : undefined}
              aria-keyshortcuts={shortcutsOn ? String(i + 1) : undefined}
              title={t("band.keyTitle", { label, n: i + 1 })}
              className={`inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-[7px] px-2.5 text-[13.5px] font-semibold pk-phone:px-0 pk-tiny:min-w-7 ${
                isLit ? "bg-pk-key text-pk-key-ink" : "text-pk-band-ink hover:bg-pk-band-ink/10"
              }`}
            >
              {ICONS[id]}
              <span className="pk-phone:sr-only">{label}</span>
            </Link>
          )
        })}
      </nav>
      <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 pk-phone:gap-1 pk-tiny:gap-0.5">
        <ReadoutSlot>
          {(fits) =>
            signalLost ? (
              <span>{t("band.readout.lost")}</span>
            ) : sample ? (
              <span>
                <span className="pk-compact:hidden">{t("band.readout.sample")}</span>
                <span className="hidden pk-compact:inline">{t("band.readout.sampleShort")}</span>
              </span>
            ) : onInicio ? (
              feed.state === "ready" ? <span>{t("band.readout.live")}</span> : null
            ) : near ? (
              <Link
                href={BASE}
                tabIndex={fits ? undefined : -1}
                aria-label={t("band.readout.nearAria", { name: near })}
                className="-mr-2 inline-flex h-8 items-center px-2 font-semibold underline-offset-[3px] hover:underline focus-visible:underline"
              >
                <span className="pk-compact:hidden">{t("band.readout.near", { name: near })}</span>
                <span className="hidden pk-compact:max-[799px]:inline">{t("band.readout.nearTiny")}</span>
                <span className="hidden pk-compact:min-[800px]:inline">{t("band.readout.nearShort", { name: near })}</span>
              </Link>
            ) : null
          }
        </ReadoutSlot>
        {!onInicio && (
          <button
            type="button"
            onClick={refresh}
            aria-label={t("band.refresh")}
            aria-busy={busy}
            title={t("band.refresh")}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border border-pk-band-ink/40 text-pk-band-ink hover:bg-pk-band-ink/10 pk-tiny:w-7"
          >
            <svg {...ICON_PROPS} strokeWidth={2} className={busy ? "pk-spin" : undefined}>
              <path d="M20 12a8 8 0 1 1-2.6-5.9" />
              <path d="M20 4v5h-5" />
            </svg>
          </button>
        )}
        <BandSearch open={searchOpen} onOpenChange={setSearchOpen} keysOn={shortcutsOn} />
        <LookPicker />
        <KeysPopover open={keysOpen} onOpenChange={setKeysOpen} where={where} screen={keysScreen} />
      </div>
    </header>
  )
}
