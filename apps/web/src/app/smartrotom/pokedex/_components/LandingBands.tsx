"use client"

import Link from "next/link"
import { useMemo, type CSSProperties, type ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import { ArrowRightIcon, Flame } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import type { DexBreakdown } from "../_hooks/useDexBreakdown"
import type { DexCounts } from "../_hooks/useDexCounts"
import type { SpawnFeed } from "../_hooks/useLiveSpawns"
import type { RegistryRow, WeekDay } from "../_utils/captureLog"
import { PokedexStatus } from "../dexUtils"
import { RARITY_META, STATUS_META } from "../_utils/dexMeta"
import { classifyRarity, formatPercentage, spawnKey, spawnLabel } from "../_utils/spawnRarity"
import { generationLabel, regionName } from "../_utils/generation"
import { ALL_TYPES, TYPE_COLORS } from "../_utils/typeColors"
import type { PossibleSpawn } from "./PossibleSpawns"
import { PokemonSprite } from "./PokemonSprite"
import { CaptureTimeline } from "./CaptureTimeline"
import { PokeballIcon, TypeGlyph } from "./ui"
import { DexBrand } from "./DexBrand"

const BASE = "/smartrotom/pokedex"
const fmt = (n: number | undefined, locale: string) => (n === undefined ? "—" : n.toLocaleString(locale))
const pad = (n: number, width = 3) => String(n).padStart(width, "0")

export type RecentCapture = { dex: number; form: string; palette: string; key: string; name: string; at: number }

/**
 * The landing has no sidebar, so this bar is its navigation: the brand, and the three places a
 * player goes most. The reference sections are one scroll away, in Explora.
 */
export function LandingNav() {
  const t = useTranslations("pokedex")
  const links = [
    { href: `${BASE}/entrada`, key: "pokemon" },
    { href: `${BASE}/spawns`, key: "spawns" },
    { href: `${BASE}/mi-pokedex`, key: "mine" },
  ]
  return (
    <nav aria-label={t("sidebar.nav")} className="relative z-10">
      <div className="mx-auto flex w-full max-w-[110rem] items-center gap-x-6 px-5 py-4 sm:px-10 2xl:px-16">
        <Link href={BASE} className="dex-focus shrink-0 rounded-md">
          <DexBrand />
        </Link>
        <ul className="m-0 ml-auto flex min-w-0 list-none gap-1 p-0">
          {links.map((s) => (
            <li key={s.key} className="shrink-0">
              <Link href={s.href} className="dex-focus block rounded-lg px-2.5 py-1.5 text-[0.8125rem] text-pk-surface-200 transition-colors hover:bg-white/[0.06] hover:text-pk-surface-50 sm:px-3">
                {t(`home.explore.${s.key}.title`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

// Fixed scatter for the radar screen: never random, so the layout does not jump between renders.
const BLIPS = [
  { left: "50%", top: "50%" },
  { left: "22%", top: "34%" },
  { left: "78%", top: "30%" },
  { left: "30%", top: "76%" },
  { left: "72%", top: "74%" },
]
const SEGMENTS = 24

/**
 * Every section of the Pokédex, in two weights. "Tu Pokédex": the three places about the
 * player, each a device module with its own screen showing live content. "Consulta": the four
 * reference sections, compact, with their size — no stock icons.
 */
export function ExploreBand({
  breakdown,
  counts,
  streak,
  week,
  spawns,
  lastCapture,
  signedOut,
}: {
  breakdown: DexBreakdown | null
  counts: DexCounts
  streak: number
  /** Monday to Sunday of the current week. */
  week: WeekDay[]
  spawns: PossibleSpawn[]
  lastCapture: RecentCapture | undefined
  signedOut: boolean
}) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const { getPokemonStatus } = usePokedexData()
  const unseenNearby = useMemo(
    () => (signedOut ? 0 : spawns.filter((s) => getPokemonStatus(s.dex, s.form || "base") === PokedexStatus.UNSEEN).length),
    [spawns, getPokemonStatus, signedOut],
  )
  const dayLetter = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: "narrow" }), [locale])
  const today = new Date().setHours(0, 0, 0, 0)

  // The next species to catch, in dex order, from the first region the player has not finished.
  const next = useMemo(() => {
    if (!breakdown || signedOut) return null
    const open = breakdown.gens.find((g) => g.total > 0 && g.caught < g.total)
    if (!open) return null
    const missing = breakdown.dexable
      .filter((p) => Number(p.generation) === open.gen && !breakdown.caughtDex.has(p.dex))
      .sort((a, b) => a.dex - b.dex)
    return { gen: open.gen, caught: open.caught, total: open.total, count: missing.length, list: missing.slice(0, 5) }
  }, [breakdown, signedOut])

  const lit = next ? Math.max(next.caught > 0 ? 1 : 0, Math.round((next.caught / next.total) * SEGMENTS)) : 0

  const mine: { href: string; key: string; figure: ReactNode; caption: ReactNode; screen: ReactNode }[] = [
    {
      href: next ? `${BASE}/entrada?gen=${next.gen}&status=missing` : `${BASE}/entrada`,
      key: "pokemon",
      figure: t("home.explore.pokemon.figure", { species: fmt(breakdown?.species.total ?? counts.pokemon, locale), forms: fmt(breakdown?.forms.total, locale) }),
      caption: next ? t("home.explore.pokemon.next", { count: next.count, region: regionName(t, next.gen) ?? generationLabel(t, next.gen) }) : null,
      screen: (
        <span className="flex h-full w-full flex-col justify-between gap-2">
          <span className="dex-door-sprites">
            {(next ? next.list.map((p) => ({ dex: p.dex, seen: breakdown?.seenDex.has(p.dex) ?? false })) : [1, 4, 7].map((dex) => ({ dex, seen: true }))).map((s) => (
              <PokemonSprite key={s.dex} id={s.dex} form="base" palette="none" width={56} height={56} forceBlack={!s.seen} />
            ))}
          </span>
          {next && (
            <span className="flex items-center gap-3">
              <span className="dex-segments">
                {Array.from({ length: SEGMENTS }, (_, i) => (
                  <span key={i} data-on={i < lit} />
                ))}
              </span>
              <span className="dex-lcd font-pk-mono shrink-0 text-xs">
                {regionName(t, next.gen) ?? generationLabel(t, next.gen)} {pad(next.caught)}/{pad(next.total)}
              </span>
            </span>
          )}
        </span>
      ),
    },
    {
      href: `${BASE}/spawns`,
      key: "spawns",
      figure: spawns.length ? t("home.explore.spawns.figure", { count: spawns.length }) : null,
      caption: unseenNearby > 0 ? t("home.explore.spawns.unseen", { count: unseenNearby }) : null,
      screen: (
        <span className="dex-door-radar">
          <span className="dex-disc" style={{ left: "50%", top: "50%", width: "120%", transform: "translate(-50%, -50%)" }}>
            <span className="dex-sweep" />
          </span>
          {spawns.slice(0, BLIPS.length).map((s, i) => (
            <span key={spawnKey(s)} className="dex-door-blip" style={BLIPS[i]}>
              <PokemonSprite id={s.dex} form={s.form || "base"} palette={s.palette || "none"} width={i === 0 ? 64 : 48} height={i === 0 ? 64 : 48} hide={true} />
            </span>
          ))}
        </span>
      ),
    },
    {
      href: `${BASE}/mi-pokedex`,
      key: "mine",
      figure: null,
      caption: lastCapture ? t("home.explore.mine.last", { name: lastCapture.name }) : null,
      screen: (
        <span className="flex h-full w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="flex items-center gap-3">
            <Flame className="h-7 w-7 shrink-0" style={{ color: streak > 0 ? "var(--dx-ink)" : "#677790" }} aria-hidden="true" />
            <span className="dex-lcd font-pk-mono text-[2.75rem] leading-none">{signedOut ? "--" : pad(streak, 2)}</span>
            <span className="max-w-[5.5rem] text-xs leading-tight text-pk-surface-300">{t("home.explore.mine.streak", { count: streak })}</span>
          </span>
          {!signedOut && (
            <span className="flex flex-col items-end gap-1.5">
              <span className="text-[0.6875rem] text-pk-surface-400">{t("home.explore.mine.week")}</span>
              <span className="dex-week">
                {week.map((d) => (
                  <span key={d.start} className="dex-week-day" data-on={d.caught > 0} data-today={d.start === today}>
                    {dayLetter.format(d.start)}
                  </span>
                ))}
              </span>
            </span>
          )}
        </span>
      ),
    },
  ]

  const reference = [
    { href: `${BASE}/localizacion`, key: "biomes", n: counts.biomes },
    { href: `${BASE}/movimientos`, key: "moves", n: counts.moves },
    { href: `${BASE}/habilidades`, key: "abilities", n: counts.abilities },
    { href: `${BASE}/tipos`, key: "types", n: ALL_TYPES.length },
  ]

  return (
    <section className="dex-band" aria-labelledby="dex-explore-title">
      <div className="mx-auto flex w-full max-w-[110rem] flex-col gap-10 px-5 py-12 sm:px-10 2xl:px-16">
        <h2 id="dex-explore-title" className="sr-only">
          {t("home.explore.title")}
        </h2>

        <div className="flex flex-col gap-4">
          <h3 className="m-0 font-pk-display text-[1.5rem] font-bold tracking-tight text-pk-surface-50">{t("home.explore.mineGroup")}</h3>
          <ul className="dex-doors m-0 list-none p-0">
            {mine.map((s, i) => (
              <li key={s.key} className="dex-rise" style={{ "--i": i } as CSSProperties}>
                <Link href={s.href} className="dex-door dex-focus">
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-pk-display text-[1.25rem] font-bold tracking-tight text-pk-surface-50">{t(`home.explore.${s.key}.title`)}</span>
                    {s.figure && <span className="dex-lcd font-pk-mono pt-1 text-xs">{s.figure}</span>}
                  </span>
                  <span className="max-w-[26rem] text-[0.8125rem] leading-snug text-pk-surface-300">{t(`home.explore.${s.key}.desc`)}</span>
                  <span className="dex-door-screen" aria-hidden="true">
                    {s.screen}
                  </span>
                  <span className="flex min-h-[1.25rem] items-center justify-between gap-3">
                    <span className="text-[0.8125rem] font-medium text-[color:var(--dx-ink)]">{s.caption}</span>
                    <ArrowRightIcon className="dex-door-arrow h-4 w-4 shrink-0" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-4">
          <h3 className="m-0 font-pk-display text-[1.125rem] font-bold tracking-tight text-pk-surface-100">{t("home.explore.refGroup")}</h3>
          <ul className="dex-refs m-0 list-none p-0">
            {reference.map((s) => (
              <li key={s.key}>
                <Link href={s.href} className="dex-ref dex-focus">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[0.9375rem] font-semibold text-pk-surface-50">{t(`home.explore.${s.key}.title`)}</span>
                    {s.n !== undefined && <span className="dex-lcd font-pk-mono text-xs">{fmt(s.n, locale)}</span>}
                  </span>
                  <span className="text-[0.8125rem] leading-snug text-pk-surface-400">{t(`home.explore.${s.key}.desc`)}</span>
                  {s.key === "types" && (
                    <span className="mt-1 flex flex-wrap gap-1" aria-hidden="true">
                      {ALL_TYPES.map((type) => (
                        <span key={type} className="grid h-[18px] w-[18px] place-items-center rounded-full text-white" style={{ background: TYPE_COLORS[type] }}>
                          <TypeGlyph type={type} size={10} />
                        </span>
                      ))}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

/**
 * One spawn on the landing: a small screen with the sprite, number and status above, the name
 * and (in game) rarity below. The two rarest render large. The shared SpawnTile stays as it is
 * on Nearby Spawns and the biome pages.
 */
function LiveCell({ spawn, status, index, sample, large, markNew }: { spawn: PossibleSpawn; status: PokedexStatus; index: number; sample: boolean; large: boolean; markNew: boolean }) {
  const t = useTranslations("pokedex")
  const form = spawn.form || "base"
  const unseen = status === PokedexStatus.UNSEEN
  const shiny = status === PokedexStatus.SHINY
  const caught = status === PokedexStatus.CAUGHT || shiny
  const tier = classifyRarity(spawn.percentage)
  const meta = RARITY_META[tier]
  const name = spawnLabel(t, spawn, unseen)
  const pct = formatPercentage(spawn.percentage)
  const statusLabel = t(STATUS_META[shiny ? "shiny" : caught ? "caught" : unseen ? "unknown" : "seen"].labelKey)
  const label = sample ? `${name} · ${statusLabel}` : `${t("home.spawns.tileAria", { name, rarity: t(meta.labelKey), pct })} · ${statusLabel}`
  const size = large ? 112 : 64

  return (
    <Link
      href={`${BASE}/entrada/${spawn.dex}/${form}`}
      aria-label={label}
      title={label}
      className="dex-live-cell dex-rise dex-focus group"
      data-large={large}
      data-unseen={unseen}
      style={{ "--i": Math.min(index, 24) } as CSSProperties}
    >
      <span aria-hidden="true" className="flex w-full items-center justify-between gap-1">
        <span className="dex-lcd font-pk-mono text-[0.6875rem]">#{pad(spawn.dex, 4)}</span>
        {unseen ? (
          markNew && <span className="dex-live-new">{t("spawntile_new")}</span>
        ) : (
          <span style={{ color: shiny ? STATUS_META.shiny.fg : caught ? STATUS_META.caught.fg : STATUS_META.seen.fg }}>
            <PokeballIcon size={13} />
          </span>
        )}
      </span>
      <span className="dex-live-cell-art">
        <PokemonSprite id={spawn.dex} form={form} palette={spawn.palette || "none"} width={size} height={size} hide={true} showStatus={false} />
      </span>
      <span className={`line-clamp-2 w-full break-words text-center font-medium leading-tight ${large ? "text-[0.9375rem]" : "text-[0.8125rem]"} ${unseen ? "text-pk-surface-400" : "text-pk-surface-50"}`}>
        {name}
      </span>
      {!sample && (
        <span aria-hidden="true" className="flex items-center justify-center gap-1.5">
          <span className="font-pk-mono text-[0.6875rem] font-semibold uppercase" style={{ color: meta.fg }}>
            {t(meta.labelKey)}
          </span>
          <span className="dex-lcd font-pk-mono text-[0.6875rem]">{pct}%</span>
        </span>
      )}
    </Link>
  )
}

/**
 * What is happening right now: the spawns around the player (live in the game, sample data on
 * the web), rarest first with the two rarest large, and — signed in — the capture timeline.
 */
export function LiveBand({
  feed,
  spawns,
  registries,
  registriesLoading,
  signedOut,
}: {
  feed: SpawnFeed
  spawns: PossibleSpawn[]
  registries: RegistryRow[] | undefined
  registriesLoading: boolean
  signedOut: boolean
}) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const sample = feed.state === "ready" && feed.sample
  const showTimeline = !signedOut
  const grid = spawns.slice(0, 12)
  // "Nuevo" on most tiles says nothing: it marks the exception only.
  const markNew = grid.filter((s) => getPokemonStatus(s.dex, s.form || "base") === PokedexStatus.UNSEEN).length * 2 < grid.length

  return (
    <section className="dex-band dex-band-live" aria-labelledby="dex-live-title">
      <div className="mx-auto flex w-full max-w-[110rem] flex-col gap-6 px-5 py-12 sm:px-10 2xl:px-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h2 id="dex-live-title" className="m-0 font-pk-display text-[1.75rem] font-bold tracking-tight text-pk-surface-50">
              {t("home.live.title")}
            </h2>
            <p className="m-0 flex items-center gap-2 text-[0.8125rem] text-pk-surface-300">
              {sample ? (
                <>
                  <span className="dex-chip">{t("home.spawns.sampleChip")}</span>
                  {t("home.spawns.sampleHint")}
                </>
              ) : (
                <>
                  <span className="dex-live-led" data-tone={feed.state === "loading" ? "warn" : "ok"} aria-hidden="true" />
                  {feed.state === "loading" ? t("home.spawns.statusScanning") : t("home.spawns.statusLive", { count: spawns.length })}
                </>
              )}
            </p>
          </div>
          <Link href={`${BASE}/spawns`} className="dex-link dex-focus inline-flex items-center gap-1 rounded text-[0.8125rem]">
            {t("home.spawns.viewAll", { count: spawns.length })}
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className={`grid min-w-0 gap-8 ${showTimeline ? "xl:grid-cols-[minmax(0,1fr)_21rem]" : ""}`}>
          <div className="flex min-w-0 flex-col gap-3">
            <h3 className="m-0 text-[0.9375rem] font-semibold text-pk-surface-100">{t("home.live.nearby")}</h3>
            {feed.state === "loading" ? (
              <div className="dex-live-grid" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i} className="dex-skel h-36" style={{ animationDelay: `${i * 70}ms` }} />
                ))}
              </div>
            ) : spawns.length === 0 ? (
              <p className="m-0 text-[0.8125rem] text-pk-surface-400">{t("home.spawns.emptyBody")}</p>
            ) : (
              <ul className="dex-live-grid m-0 list-none p-0">
                {grid.map((s, i) => (
                  <li key={spawnKey(s)} data-large={i < 2}>
                    <LiveCell spawn={s} index={i} sample={sample} large={i < 2} markNew={markNew} status={getPokemonStatus(s.dex, s.form || "base")} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {showTimeline && (
            <div className="dex-live-log flex min-w-0 flex-col gap-3">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="m-0 text-[0.9375rem] font-semibold text-pk-surface-100">{t("home.timeline.title")}</h3>
                <Link href={`${BASE}/mi-pokedex#dex-mine-journal`} className="dex-link dex-focus inline-flex items-center gap-1 rounded text-[0.8125rem]">
                  {t("home.live.allCaptures")}
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
              <CaptureTimeline registries={registries} loading={registriesLoading} signedOut={false} maxRows={6} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
