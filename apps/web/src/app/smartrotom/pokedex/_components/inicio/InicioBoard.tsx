"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useBoffSession } from "@/services/useBoffSession"
import { EyesMark, FollowMark } from "../DexBrand"
import { VoiceLine } from "../VoiceLine"
import type { PossibleSpawn } from "../PossibleSpawns"
import { useBoardFit } from "../../_hooks/useBoardFit"
import { MORE_H } from "../../_utils/boardFit"
import { RARITY_META } from "../../_utils/dexMeta"
import { liveChange, FILTERS, groupByRarity, voiceSentence, type InicioFilter, type RarityGroup, type VoicePart, type VoiceRef } from "../../_utils/inicio"
import { spawnKey } from "../../_utils/spawnRarity"
import { entryHref, InicioTile, RarityPips, type TileStatus } from "./InicioTile"

/** What the player's own data is doing: it decides the marks, the counts and the three player filters. */
export type PlayerState = "ready" | "loading" | "signedOut" | "error"

/**
 * The three states of the player's own data (A-15): signed out (no session or no Minecraft player),
 * loading, or failed. A failure is never reported as signed out.
 */
export function usePlayerState(): PlayerState {
  const uuid = useRotomUuid()
  const { status } = useBoffSession()
  const { pokedexData, isLoading, error } = usePokedexData()
  if (status === "unauthenticated" || (status === "authenticated" && !uuid)) return "signedOut"
  if (status === "loading") return "loading"
  if (pokedexData) return "ready"
  if (isLoading) return "loading"
  if (error) return "error"
  return "loading"
}

export type InicioBoardProps = {
  feedLoading: boolean
  sample: boolean
  lost: boolean
  stale: boolean
  /** The whole reading (live, stale or sample), unfiltered. */
  spawns: PossibleSpawn[]
  /** What the filter keeps. */
  shown: PossibleSpawn[]
  filter: InicioFilter
  counts: Record<InicioFilter, number>
  player: PlayerState
  followedCount: number
  tileStatus: (spawn: PossibleSpawn) => TileStatus
  isFollowed: (spawn: PossibleSpawn) => boolean
  /** The first followed Pokémon of the reading, and the rarest one, as the voice line names them. */
  followedRef: VoiceRef | null
  newKeys: ReadonlySet<string>
  prevKeys: ReadonlySet<string> | null
  changedAt: number | null
  lastReadAt: number | null
  busy: boolean
  selected: string | null
  onSelect: (key: string) => void
  onPreview: (key: string | null) => void
  onFilter: (filter: InicioFilter) => void
  onRefresh: () => void
  onRetryReading: () => void
  onRetryDex: () => void
}

// ---- Keyboard: two-dimensional arrows over the tiles as drawn ----------------------------------

const MOVES = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]

/** Left and Right follow the order; Up and Down pick the nearest tile in the next row. */
function move2d(options: HTMLElement[], current: HTMLElement, key: string): HTMLElement {
  const i = options.indexOf(current)
  if (i < 0) return options[0] ?? current
  if (key === "Home") return options[0]
  if (key === "End") return options[options.length - 1]
  if (key === "ArrowRight") return options[Math.min(options.length - 1, i + 1)]
  if (key === "ArrowLeft") return options[Math.max(0, i - 1)]
  const c = current.getBoundingClientRect()
  const cx = c.left + c.width / 2
  const cy = c.top + c.height / 2
  const dir = key === "ArrowDown" ? 1 : -1
  let best: { el: HTMLElement; score: number } | null = null
  for (const el of options) {
    const r = el.getBoundingClientRect()
    const dy = (r.top + r.height / 2 - cy) * dir
    if (dy < 6) continue
    const score = Math.round(dy / 6) * 10000 + Math.abs(r.left + r.width / 2 - cx)
    if (!best || score < best.score) best = { el, score }
  }
  return best ? best.el : current
}

/** Arrows, Home and End move the selection; Enter opens the entry at Área. */
function useBoardKeys(byKey: ReadonlyMap<string, PossibleSpawn>, selected: string | null, onSelect: (key: string) => void) {
  const router = useRouter()
  return useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const current = (e.target as HTMLElement).closest<HTMLElement>("[role=option]")
      if (!current) return
      if (e.key === "Enter") {
        const spawn = byKey.get(current.dataset.key ?? "")
        if (spawn) {
          e.preventDefault()
          router.push(entryHref(spawn))
        }
        return
      }
      if (!MOVES.includes(e.key)) return
      e.preventDefault()
      const options = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=option]")]
      const next = move2d(options, current, e.key)
      if (next !== current && next.dataset.key) {
        onSelect(next.dataset.key)
        next.focus()
      }
    },
    [byKey, router, selected, onSelect],
  )
}

// ---- Age of the reading, ticking on its own ------------------------------------------------------

function useAge(lastReadAt: number | null): { seconds: number } | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (lastReadAt === null) return
    setNow(Date.now())
    const id = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now())
    }, 1000)
    return () => window.clearInterval(id)
  }, [lastReadAt])
  return lastReadAt === null ? null : { seconds: Math.max(0, Math.round((now - lastReadAt) / 1000)) }
}

function ageText(t: ReturnType<typeof useTranslations>, seconds: number): string {
  return seconds < 60 ? t("inicio.ageSeconds", { s: seconds }) : t("inicio.ageMinutes", { m: Math.floor(seconds / 60) })
}

/** «leído hace 12 s», or «leyendo…» while a read is in flight. Only this child re-renders each second. */
function ReadAge({ lastReadAt, busy, sample }: { lastReadAt: number | null; busy: boolean; sample: boolean }) {
  const t = useTranslations("pokedex")
  const age = useAge(sample ? null : lastReadAt)
  if (sample && !busy)
    return (
      <span className="inline-block min-w-[132px] whitespace-nowrap text-right tabular-nums pk-compact:min-w-[68px]">
        <span className="pk-compact:hidden">{t("inicio.sampleLabel")}</span>
        <span className="hidden pk-compact:inline">{t("inicio.sampleLabelShort")}</span>
      </span>
    )
  const ago = age ? ageText(t, age.seconds) : ""
  const full = busy ? t("inicio.readingNow") : age ? t("inicio.read", { age: ago }) : ""
  // Under pk-compact the head has no room for «leído»: the age alone («hace 12 s»), with the slot sized for the longest.
  const short = busy ? t("inicio.readingNow") : ago
  return (
    <span className="inline-block min-w-[132px] whitespace-nowrap text-right tabular-nums pk-compact:min-w-[68px]">
      <span className="pk-compact:hidden">{full}</span>
      <span className="hidden pk-compact:inline">{short}</span>
    </span>
  )
}

function BannerAge({ lastReadAt }: { lastReadAt: number | null }) {
  const t = useTranslations("pokedex")
  const age = useAge(lastReadAt)
  return <>{t("inicio.banner", { age: age ? ageText(t, age.seconds) : "—" })}</>
}

// ---- Small pieces ------------------------------------------------------------------------------------

const REFRESH_PROPS = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const

function RetryButton({ onClick, className = "", label }: { onClick: () => void; className?: string; label?: string }) {
  const t = useTranslations("pokedex")
  return (
    <button type="button" onClick={onClick} className={`inline-flex h-8 flex-none items-center gap-1.5 rounded-[7px] border border-pk-ln-3 px-2.5 text-[13px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3 ${className}`}>
      <svg {...REFRESH_PROPS} width={14} height={14}>
        <path d="M20 12a8 8 0 1 1-2.6-5.9" />
        <path d="M20 4v5h-5" />
      </svg>
      {label ?? t("inicio.retry")}
    </button>
  )
}

function Legend({ showNote, dexUnknown }: { showNote: boolean; dexUnknown: boolean }) {
  const t = useTranslations("pokedex")
  const note = t("inicio.pctNote")
  const short = t("inicio.pctNoteShort")
  const dim = dexUnknown ? "opacity-60" : ""
  // No room for every word at 854 when the note is there: the three dimmed entries keep their words for screen readers only.
  const labelCls = dexUnknown ? "pk-compact:sr-only" : ""
  return (
    <ul aria-label={t("inicio.legendLabel")} className="m-0 flex min-w-0 list-none flex-nowrap items-center gap-x-3 p-0 text-[12px] leading-8 whitespace-nowrap text-pk-tx-2 pk-compact:gap-x-2 pk-phone:flex-wrap pk-phone:leading-6 [&>li]:flex-none">
      {dexUnknown && (
        // The banner above says the Pokédex failed; here the dimmed marks carry it and the words stay for screen readers.
        <li className="sr-only">{t("inicio.legendNoDex")}</li>
      )}
      <li className={`inline-flex items-center gap-1.5 ${dim}`}>
        <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="text-pk-mark-caught"><circle cx="5" cy="5" r="5" fill="currentColor" /></svg>
        <span className={labelCls}>{t("dexStatus.caught")}</span>
      </li>
      <li className={`inline-flex items-center gap-1.5 ${dim}`}>
        <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="text-pk-mark-seen"><circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
        <span className={labelCls}>{t("dexStatus.seen")}</span>
      </li>
      <li className={`inline-flex items-center gap-1.5 ${dim}`}>
        <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="text-pk-mark-unseen"><circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2.4 1.8" /></svg>
        <span className={labelCls}>{t("inicio.legend.unseen")}</span>
      </li>
      <li className="inline-flex items-center gap-1.5">
        <FollowMark size={14} />
        {t("inicio.legend.following")}
      </li>
      {(
        <li title={showNote && !dexUnknown ? note : undefined} aria-hidden={!showNote || dexUnknown || undefined} className={`!min-w-0 !flex-initial truncate text-pk-tx-3 ${dexUnknown ? "hidden" : showNote ? "" : "invisible"}`}>
          <span className="pk-compact:hidden">{note}</span>
          <span className="hidden pk-compact:inline">{short}</span>
        </li>
      )}
    </ul>
  )
}

/** Every shown signal at the 64 step, for what did not fit on the board. */
function AllSignals({
  spawns,
  byKey,
  selected,
  sample,
  tileStatus,
  isFollowed,
  newKeys,
  onSelect,
  onClose,
}: {
  spawns: PossibleSpawn[]
  byKey: ReadonlyMap<string, PossibleSpawn>
  selected: string | null
  sample: boolean
  tileStatus: (spawn: PossibleSpawn) => TileStatus
  isFollowed: (spawn: PossibleSpawn) => boolean
  newKeys: ReadonlySet<string>
  onSelect: (key: string) => void
  onClose: () => void
}) {
  const t = useTranslations("pokedex")
  const pick = useCallback(
    (key: string) => {
      onSelect(key)
      onClose()
    },
    [onSelect, onClose],
  )
  const move = useCallback((key: string) => onSelect(key), [onSelect])
  const onKeyDown = useBoardKeys(byKey, selected, move)
  const fit = { step: 64, th: 70, txt: sample ? (0 as const) : (1 as const) }
  const current = selected && byKey.has(selected) ? selected : spawns[0] ? spawnKey(spawns[0]) : null
  return (
    <ModalShell
      scope="pk-app font-pk text-pk-tx-1"
      label={t("inicio.allTitle", { count: spawns.length })}
      onClose={onClose}
      scrimClassName="z-50 flex items-center justify-center bg-black/60 p-3"
      className="flex max-h-full w-full max-w-[720px] flex-col gap-3 rounded-xl border border-pk-ln-2 bg-pk-gr-2 p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-pc-display text-[18px] font-bold text-pk-tx-1">{t("inicio.allTitle", { count: spawns.length })}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("teclas.close")}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-pk-tx-2 hover:bg-pk-gr-3 hover:text-pk-tx-1"
        >
          <svg {...REFRESH_PROPS} strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div role="listbox" aria-label={t("inicio.boardLabel")} onKeyDown={onKeyDown} style={{ "--ts": "64px", "--th": "70px" } as CSSProperties} className="flex min-h-0 flex-wrap content-start gap-1.5 overflow-y-auto p-1">
        {spawns.map((spawn) => {
          const key = spawnKey(spawn)
          return (
            <InicioTile
              key={key}
              spawn={spawn}
              status={tileStatus(spawn)}
              followed={isFollowed(spawn)}
              selected={key === selected}
              isNew={newKeys.has(key)}
              fit={fit}
              sample={sample}
              tabIndex={key === current ? 0 : -1}
              onSelect={pick}
              onPreview={noop}
            />
          )
        })}
      </div>
    </ModalShell>
  )
}

const noop = () => {}

// ---- The board ---------------------------------------------------------------------------------------

/**
 * «Cerca de ti»: the head (title, count, the four filters, the age of the reading, refresh), one
 * line that is either the voice or the banner of a lost signal, the signals grouped by rarity at the
 * largest tile size that fits without scrolling, and a footer with the way down and the legend.
 */
export function InicioBoard(props: InicioBoardProps) {
  const { feedLoading, sample, lost, stale, spawns, shown, filter, counts, player, followedCount, tileStatus, isFollowed, followedRef, newKeys, prevKeys, changedAt, lastReadAt, busy, selected, onSelect, onPreview, onFilter, onRefresh, onRetryReading, onRetryDex } = props
  const t = useTranslations("pokedex")
  const [allOpen, setAllOpen] = useState(false)
  const [liveText, setLiveText] = useState("")

  const playerReady = player === "ready"
  const groups: RarityGroup[] = useMemo(() => groupByRarity(shown), [shown])
  const flatList = useMemo(() => groups.flatMap((g) => g.spawns), [groups])
  const sizes = useMemo(() => (sample ? [flatList.length] : groups.map((g) => g.spawns.length)), [sample, flatList, groups])
  const { ref: slotRef, fit } = useBoardFit(sizes, sample)
  const byKey = useMemo(() => new Map(spawns.map((s) => [spawnKey(s), s] as const)), [spawns])

  const onKeyDown = useBoardKeys(byKey, selected, onSelect)

  // The polite live region speaks only when the set of signals changed in a live reading.
  const keysNow = useMemo(() => new Set(spawns.map(spawnKey)), [spawns])
  const lastChange = useRef<number | null>(changedAt)
  useEffect(() => {
    if (changedAt === null || changedAt === lastChange.current) return
    lastChange.current = changedAt
    if (sample) return
    const change = liveChange(prevKeys, keysNow)
    setLiveText(change ? t("inicio.liveChange", { count: change.count, added: change.added, gone: change.gone }) : "")
  }, [changedAt, prevKeys, keysNow, sample, t])

  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const scrollTo = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" })
    el.focus({ preventScroll: true })
  }

  // ---- The voice line ----
  const playerLoading = player === "loading"
  const voice: VoicePart[] = voiceSentence({
    feed: feedLoading || (playerLoading && !lost && !stale && !sample) ? "loading" : "ready",
    lost,
    stale,
    sample,
    signedOut: player === "signedOut",
    dexError: player === "error",
    count: spawns.length,
    shown: shown.length,
    filter,
    followedCount,
    followed: followedRef,
  })
  const sayRef = (ref: VoiceRef) => ("name" in ref ? ref.name : t("voice.unseenName", { no: ref.unseenNo }))
  // The head says «N señales» except under pk-compact; then the voice keeps the count clause.
  const voiceParts = voice.map((part, i) => ({ key: `${part.key}:${i}`, text: t(part.key, { count: part.count ?? 0, name: part.ref ? sayRef(part.ref) : "" }), headSaysIt: part.key === "voice.reading" && voice.length > 1 }))

  const quiet = voice.length === 1 && voice[0].key === "voice.reading"

  // ---- What fills the body ----
  type Empty = { title: string; hint: string; action?: ReactNode }
  let empty: Empty | null = null
  if (!feedLoading) {
    // One retry cue: the button and the automatic retry live in a single sentence.
    if (lost)
      empty = {
        title: t("inicio.lost.title"),
        hint: "",
        action: (
          <span className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13px] text-pk-tx-2">
            <RetryButton onClick={onRetryReading} label={t("inicio.retryNow")} />
            <span>{t("inicio.lost.auto")}</span>
          </span>
        ),
      }
    else if (spawns.length === 0) empty = { title: t("inicio.empty.noneTitle"), hint: t("inicio.empty.noneHint") }
    else if (shown.length === 0) {
      const showAll = (
        <button type="button" onClick={() => onFilter("all")} className="pk-link inline-flex h-8 items-center rounded-[7px] border border-pk-ln-3 px-3 text-[13px] font-semibold">
          {t("inicio.empty.showAll")}
        </button>
      )
      if (filter === "following") {
        empty =
          followedCount > 0
            ? { title: t("inicio.empty.followAwayTitle"), hint: t("inicio.empty.followAwayHint", { count: followedCount }), action: showAll }
            : { title: t("inicio.empty.followNoneTitle"), hint: t("inicio.empty.followNoneHint"), action: showAll }
      } else if (filter === "missing") empty = { title: t("inicio.empty.missingTitle"), hint: t("inicio.empty.missingHint"), action: showAll }
      else empty = { title: t("inicio.empty.unseenTitle"), hint: t("inicio.empty.unseenHint"), action: showAll }
    }
  }

  const showTiles = !feedLoading && !empty && Boolean(fit)
  const current = selected && shown.some((s) => spawnKey(s) === selected) ? selected : flatList[0] ? spawnKey(flatList[0]) : null

  const tile = (spawn: PossibleSpawn) => {
    const key = spawnKey(spawn)
    return (
      <InicioTile
        key={key}
        spawn={spawn}
        status={tileStatus(spawn)}
        followed={isFollowed(spawn)}
        selected={key === selected}
        isNew={newKeys.has(key)}
        fit={fit!}
        sample={sample}
        tabIndex={key === current ? 0 : -1}
        onSelect={onSelect}
        onPreview={onPreview}
      />
    )
  }

  // Tiles each group shows once some wait behind «+N».
  const rows = (() => {
    if (!showTiles || !fit) return []
    if (sample) return [{ tier: null as null, label: "", spawns: flatList.slice(0, fit.sizes[0] ?? flatList.length) }]
    return groups.slice(0, fit.sizes.length).map((g, i) => ({ tier: g.tier, label: t(RARITY_META[g.tier].labelKey), spawns: g.spawns.slice(0, fit.sizes[i]), total: g.spawns.length }))
  })()

  // «+N más»: the rarities the hidden signals belong to, for the button's accessible name.
  const hiddenByRarity = rows
    .map((r, i) => ({ label: r.label, n: ("total" in r ? r.total : r.spawns.length) - r.spawns.length, i }))
    .concat(groups.slice(rows.length).map((g, k) => ({ label: t(RARITY_META[g.tier].labelKey), n: g.spawns.length, i: rows.length + k })))
    .filter((r) => r.n > 0 && r.label)
    .map((r) => `${r.label} ${r.n}`)
    .join(", ")

  const filterLabels: Record<InicioFilter, string> = { all: t("inicio.filter.all"), missing: t("inicio.filter.missing"), unseen: t("inicio.filter.unseen"), following: t("inicio.filter.following") }
  const dense = fit?.layout === "dense"
  const showNote = Boolean(showTiles && fit && fit.txt >= 1 && !sample)
  const bannerOn = stale && !sample
  const hostile = (f: InicioFilter) => f !== "all" && !playerReady

  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-2 px-5 pt-3.5 pk-compact:gap-1.5 pk-compact:px-3 pk-compact:pt-2">
      {/* Head, line 1 */}
      <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1 pk-compact:gap-x-2">
        <h1 id="ini-title" className="m-0 font-pc-display text-[24px] font-bold leading-none text-pk-tx-1 pk-compact:text-[18px]">
          {t("inicio.title")}
        </h1>
        <span className="inline-block min-w-[88px] whitespace-nowrap font-pk-mono text-[13px] text-pk-tx-2 pk-compact:hidden">
          {feedLoading || lost ? "" : t("inicio.signals", { count: spawns.length })}
        </span>
        <div role="group" aria-label={t("inicio.filterLabel")} className={`inline-flex flex-none overflow-hidden rounded-[7px] border border-pk-ln-2 pk-phone:grid pk-phone:w-full pk-phone:grid-cols-2 ${feedLoading ? "opacity-60" : ""}`}>
          {FILTERS.map((f) => {
            const on = filter === f && (f === "all" || playerReady)
            const off = hostile(f) || feedLoading
            const count = feedLoading || lost ? null : f === "all" ? counts.all : playerReady ? counts[f] : null
            // The Pokédex failed: the three player counts read «—» (the banner says why), they do not vanish.
            const unknown = f !== "all" && player === "error" && !feedLoading && !lost
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                aria-disabled={off || undefined}
                onClick={() => {
                  if (!off) onFilter(f)
                }}
                className={`inline-flex h-8 items-center gap-1.5 px-2.5 text-[13px] font-semibold focus-visible:outline-offset-[-2px] pk-compact:gap-1 pk-compact:px-[7px] pk-compact:text-[12.5px] ${
                  on ? "bg-pk-gr-3 text-pk-tx-1 shadow-[inset_0_-2px_0_rgb(var(--pk-p-400))]" : off ? "text-pk-tx-3" : "text-pk-tx-2 hover:bg-pk-gr-2 hover:text-pk-tx-1"
                }`}
              >
                {filterLabels[f]}
                <span className="inline-block min-w-[24px] text-left font-pk-mono text-[12px] font-medium tabular-nums text-pk-tx-2 pk-compact:min-w-[16px]">
                  {unknown ? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">{t("inicio.legendNoDex")}</span>
                    </>
                  ) : count === null ? "" : count}
                  {bannerOn && count !== null && <span className="sr-only"> {t("inicio.countOld")}</span>}
                </span>
              </button>
            )
          })}
        </div>
        <div className="ml-auto flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-pk-tx-2 pk-compact:text-[12px]">
          <ReadAge lastReadAt={lastReadAt} busy={busy} sample={sample} />
          {!sample && <span aria-hidden={lost || feedLoading || undefined} className={`whitespace-nowrap pk-compact:hidden ${lost || feedLoading ? "invisible" : ""}`}>· {t("inicio.auto")}</span>}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          aria-label={t("inicio.refresh")}
          title={t("inicio.refresh")}
          aria-busy={busy}
          className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-[7px] border border-pk-ln-2 text-pk-tx-1 hover:bg-pk-gr-2"
        >
          <svg {...REFRESH_PROPS} className={busy ? "pk-spin" : undefined}>
            <path d="M20 12a8 8 0 1 1-2.6-5.9" />
            <path d="M20 4v5h-5" />
          </svg>
        </button>
        </div>
      </div>

      {/* Head, line 2: the banner of a lost signal, the dex error, or the voice */}
      {bannerOn ? (
        <p role="status" className="m-0 flex h-9 flex-none items-center gap-2 rounded-[6px] border border-pk-mark-seen/50 bg-pk-mark-seen/10 px-2.5 text-[13px] text-pk-tx-1 pk-compact:h-8 pk-compact:border-0 pk-compact:text-[12.5px]">
          <EyesMark size="sm" state="shut" />
          <span className="min-w-0">
            <b className="font-semibold">
              <BannerAge lastReadAt={lastReadAt} />
            </b>
            <span className="pk-compact:hidden"> «{t("voice.lost")}»</span>
          </span>
          <RetryButton onClick={onRetryReading} className="ml-auto" />
        </p>
      ) : player === "error" && !lost && !feedLoading ? (
        <VoiceLine role="alert" className="h-9 flex-none pk-compact:h-8" action={<RetryButton onClick={onRetryDex} className="ml-auto" />}>
          {t("voice.dexError")}
        </VoiceLine>
      ) : quiet ? (
        // Nothing new to say (the filter tabs already say the count): a blank of the same height, so nothing moves when a followed Pokémon shows up.
        <div aria-hidden="true" className="h-9 flex-none pk-compact:h-8" />
      ) : (
        <VoiceLine state={lost ? "shut" : "normal"} className="h-9 flex-none pk-compact:h-8">
          <span key={voiceParts.map((part) => part.key).join("|")}>
            {voiceParts.map((part, i) => (
              <span key={part.key} className={part.headSaysIt ? "hidden pk-compact:inline" : undefined}>
                {i > 0 && !voiceParts[i - 1].headSaysIt ? " " : ""}
                {part.text}
                {part.headSaysIt ? " " : ""}
              </span>
            ))}
          </span>
        </VoiceLine>
      )}

      {/* Body: sized by the layout alone, never by its tiles */}
      <div ref={slotRef} className="relative min-h-0 flex-1">
        {feedLoading || !fit ? (
          <div aria-hidden="true" className="absolute inset-0 flex flex-col overflow-hidden">
            {[5, 8, 6, 4, 3].map((n, i) => (
              <div key={i} className={`grid flex-none items-start ${i > 0 ? "border-t border-pk-ln-1" : ""}`} style={{ gridTemplateColumns: "128px minmax(0,1fr)", paddingTop: i > 0 ? 8 : 0, marginTop: i > 0 ? 8 : 0 }}>
                <span className="flex min-w-0 flex-col justify-center gap-[5px] pr-2" style={{ minHeight: 70 }}>
                  <i className="pk-sk block h-3 w-4/5" />
                  <i className="pk-sk block h-2.5 w-1/2" />
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: n }, (_, k) => (
                    <i key={k} className="pk-sk block h-[70px] w-16 flex-none" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : empty ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
            <p className="m-0 text-[15px] font-semibold text-pk-tx-1">{empty.title}</p>
            {empty.hint && <p className="m-0 max-w-[44ch] text-[13px] text-pk-tx-2">{empty.hint}</p>}
            {empty.action && <div className="mt-1">{empty.action}</div>}
          </div>
        ) : (
          <div
            role="listbox"
            aria-label={t("inicio.boardLabel")}
            aria-busy={busy}
            onKeyDown={onKeyDown}
            onMouseLeave={() => onPreview(null)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onPreview(null)
            }}
            className={`absolute inset-0 overflow-clip [overflow-clip-margin:6px] ${stale ? "[&_.pk-nb-tile:not(.is-un)_.pk-nb-art_img]:opacity-80 [&_.pk-nb-tile:not(.is-un)_.pk-nb-art_img]:grayscale-[.5] [&_.pk-nb-fol]:opacity-80" : ""}`}
            style={{ "--ts": `${fit.step}px`, "--th": `${fit.th}px` } as CSSProperties}
          >
            {rows.map((row, i) => {
              return (
                <div
                  key={row.tier ?? "flat"}
                  role="group"
                  aria-label={row.tier ? `${row.label}, ${row.total}` : undefined}
                  className={`grid items-start ${i > 0 ? "border-t border-pk-ln-1" : ""}`}
                  style={{ gridTemplateColumns: fit.lw ? `${fit.lw}px minmax(0,1fr)` : "minmax(0,1fr)", marginTop: i > 0 ? fit.gg : 0, paddingTop: i > 0 ? fit.gg : 0 }}
                >
                  {row.tier && (
                    <span className="flex min-w-0 flex-col justify-center gap-[5px] pr-2" style={{ minHeight: fit.th }} aria-hidden="true">
                      {dense ? (
                        <span className="text-[12px] font-semibold leading-[14px] text-pk-tx-1">
                          {row.label}{" "}
                          <span className="inline-flex items-center gap-1 whitespace-nowrap align-middle">
                            <RarityPips tier={row.tier} />
                            <span className="font-pk-mono text-[12px] font-medium tabular-nums text-pk-tx-2">{row.total}</span>
                          </span>
                        </span>
                      ) : (
                        <>
                          <b className="text-[12.5px] font-semibold leading-[1.15] text-pk-tx-1 pk-compact:text-[12px]">{row.label}</b>
                          <span className="inline-flex items-center gap-[7px]">
                            <RarityPips tier={row.tier} />
                            <span className="font-pk-mono text-[12px] font-medium tabular-nums text-pk-tx-2">{row.total}</span>
                          </span>
                        </>
                      )}
                    </span>
                  )}
                  <div className="flex flex-wrap" style={{ gap: fit.tg }}>
                    {row.spawns.map(tile)}
                  </div>
                </div>
              )
            })}
            {fit.hidden > 0 && (
              <div
                className="grid items-center border-t border-pk-ln-1"
                style={{ gridTemplateColumns: fit.lw ? `${fit.lw}px minmax(0,1fr)` : "minmax(0,1fr)", marginTop: fit.gg, paddingTop: fit.gg, height: MORE_H + fit.gg + 1 }}
              >
                <button
                  type="button"
                  onClick={() => setAllOpen(true)}
                  aria-haspopup="dialog"
                  aria-label={t("inicio.moreAria", { count: fit.hidden, rarities: hiddenByRarity })}
                  title={hiddenByRarity}
                  className="col-span-full block h-7 w-fit max-w-full truncate rounded-[5px] border border-dashed border-pk-ln-3 px-2 font-pk-mono text-[12.5px] font-semibold leading-[26px] text-pk-sel-ring"
                >
                  <span>{t("inicio.more", { count: fit.hidden })}</span>
                  {/* What the hidden signals are, so the button says what it hides; one line, cut by the row's width. */}
                  {hiddenByRarity && <span className="ml-1.5 font-sans text-[12px] font-normal text-pk-tx-2">· {hiddenByRarity}</span>}
                </button>
              </div>
            )}
          </div>
        )}
        <p aria-live="polite" className="sr-only">
          {liveText}
        </p>
      </div>

      {/* Footer: the way down, and what the marks mean */}
      <div className="flex h-8 flex-none items-center justify-between gap-x-4 overflow-hidden border-t border-pk-ln-1 pk-compact:gap-x-2 pk-phone:h-auto pk-phone:flex-wrap pk-phone:py-0.5">
        <nav aria-label={t("inicio.strip.more")} className="flex flex-none items-center gap-1 text-[12.5px] pk-compact:text-[12px]">
          <span aria-hidden="true" className="mr-1 text-pk-tx-3 pk-compact:hidden">
            {t("inicio.strip.more")}
          </span>
          <button type="button" onClick={() => scrollTo("ini-you")} className="pk-link inline-flex h-8 items-center rounded-[5px] px-1.5 font-semibold">
            {t("you.title")}
          </button>
          <button type="button" onClick={() => scrollTo("ini-ref")} className="pk-link inline-flex h-8 items-center gap-1 rounded-[5px] px-1.5 font-semibold">
            {t("band.key.consulta")}
            <svg {...REFRESH_PROPS} width={12} height={12}>
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
          </button>
        </nav>
        <Legend showNote={showNote} dexUnknown={player === "error"} />
      </div>

      {allOpen && (
        <AllSignals
          spawns={flatList}
          byKey={byKey}
          selected={selected}
          sample={sample}
          tileStatus={tileStatus}
          isFollowed={isFollowed}
          newKeys={newKeys}
          onSelect={onSelect}
          onClose={() => setAllOpen(false)}
        />
      )}
    </section>
  )
}
