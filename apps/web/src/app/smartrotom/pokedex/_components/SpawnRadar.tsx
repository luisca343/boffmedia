"use client"

import Link from "next/link"
import { useMemo, useState, type CSSProperties, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { ArrowRightIcon, MapPinIcon, RefreshCwIcon, Crown, type IconGlyph } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus, PILL_STATUS } from "../dexUtils"
import { RARITY_META } from "../_utils/dexMeta"
import { classifyRarity, formatPercentage, spawnKey, spawnLabel, type RarityTier } from "../_utils/spawnRarity"
import { SPAWN_REFRESH_MS, useCountdown, type PlayerSpot, type SpawnFeed } from "../_hooks/useLiveSpawns"
import type { PossibleSpawn } from "./PossibleSpawns"
import { PokemonSprite } from "./PokemonSprite"
import { SpawnTile } from "./SpawnTile"
import { PokeballIcon, StatusPill, TypeChip } from "./ui"

type Filter = "all" | "ultra" | "rare"
const FILTER_TIERS: Record<Filter, RarityTier[] | null> = { all: null, ultra: ["legendary", "ultra"], rare: ["rare"] }
const GRID_LIMIT = 18

/**
 * The home hero: a radar over the live spawns around the player. The rarest one
 * is spotlit on a stage in its type colour (the page accent follows it); the rest
 * fill a grid tinted per rarity tier. Loading, empty and unavailable are all
 * designed states of the same radar, never a bare spinner or a blank card.
 */
export function SpawnRadar({
  feed,
  spawns,
  spotlightTypes,
  spot,
  nextAt,
  busy,
  onRefresh,
}: {
  feed: SpawnFeed
  /** Ready spawns, rarest first. */
  spawns: PossibleSpawn[]
  spotlightTypes: string[]
  spot: PlayerSpot | null
  nextAt: number | null
  busy: boolean
  onRefresh: () => void
}) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const [filter, setFilter] = useState<Filter>("all")
  const seconds = useCountdown(nextAt)

  const tiers = useMemo(() => spawns.map((s) => classifyRarity(s.percentage)), [spawns])
  const counts = useMemo(() => {
    const c: Partial<Record<RarityTier, number>> = {}
    for (const tier of tiers) c[tier] = (c[tier] ?? 0) + 1
    return c
  }, [tiers])

  const [spotlight, ...rest] = spawns
  const restTiers = tiers.slice(1)
  const allowed = FILTER_TIERS[filter]
  const grid = rest
    .map((s, i) => ({ s, tier: restTiers[i] }))
    .filter(({ tier }) => !allowed || allowed.includes(tier))
  const filterCount = (f: Filter) => {
    const allowedTiers = FILTER_TIERS[f]
    return allowedTiers ? allowedTiers.reduce((n, tier) => n + (counts[tier] ?? 0), 0) : spawns.length
  }

  const ready = feed.state === "ready"
  const sample = feed.state === "ready" && feed.sample
  const status =
    feed.state === "loading"
      ? { tone: "warn", text: t("home.spawns.statusScanning") }
      : { tone: "ok", text: t("home.spawns.statusLive", { count: spawns.length }) }

  return (
    <section className="dex-radar" aria-labelledby="dex-radar-title" aria-busy={feed.state === "loading" || busy}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <h2 id="dex-radar-title" className="m-0 font-pk-display text-[1.125rem] font-bold leading-tight tracking-tight text-pk-surface-50">
            {t("home.spawns.title")}
          </h2>
          {sample ? (
            <p className="m-0 mt-1">
              <span className="dex-chip" title={t("home.spawns.sampleHint")}>
                {t("home.spawns.sampleChip")}
              </span>
            </p>
          ) : (
            <p className="m-0 mt-1 flex items-center gap-2 text-xs text-pk-surface-400">
              <span className="dex-live-led" data-tone={status.tone} aria-hidden="true" />
              {status.text}
            </p>
          )}
        </div>

        {spot && (
          <span className="dex-chip font-pk-mono" title={t("home.spawns.locationAria", spotValues(spot))}>
            <MapPinIcon className="h-3.5 w-3.5 text-pk-surface-400" aria-hidden="true" />
            <span className="sr-only">{t("home.spawns.locationAria", spotValues(spot))}</span>
            <span aria-hidden="true">
              {worldName(spot.world)} · {Math.round(spot.x)} {Math.round(spot.y)} {Math.round(spot.z)}
            </span>
          </span>
        )}

        <div className="ml-auto flex items-center gap-3">
          {ready && spawns.length > 1 && (
            <div className="dex-seg" role="group" aria-label={t("home.spawns.filterAria")}>
              {(
                [
                  ["all", t("spawnscard_all")],
                  ["ultra", t("spawnscard_ultra")],
                  ["rare", t("spawnscard_rares")],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className="dex-focus">
                  {label}
                  <span className="dex-seg-n">{filterCount(id)}</span>
                </button>
              ))}
            </div>
          )}
          {feed.state === "loading" || nextAt !== null ? (
            <CountdownButton seconds={seconds} busy={busy || feed.state === "loading"} onClick={onRefresh} />
          ) : null}
        </div>
      </header>

      {feed.state === "loading" ? (
        <RadarState idle={false} title={t("home.spawns.loadingTitle")} body={t("home.spawns.loadingBody")} skeleton />
      ) : !spotlight ? (
        <RadarState idle={false} title={t("home.spawns.emptyTitle")} body={t("home.spawns.emptyBody")} />
      ) : (
        <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
          <Spotlight
            spawn={spotlight}
            tier={tiers[0]}
            types={spotlightTypes}
            status={getPokemonStatus(spotlight.dex, spotlight.form || "base")}
            sample={sample}
          />

          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* The tier chips say what the grid is; the heading stays for screen readers. */}
              <h3 className="sr-only">{t("home.spawns.gridTitle")}</h3>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={t("home.spawns.legendAria")}>
                {(["legendary", "ultra", "rare", "uncommon", "common"] as const)
                  .filter((tier) => counts[tier])
                  .map((tier) => (
                    <li key={tier} className="dex-tier-pill" style={{ "--tier": RARITY_META[tier].fg } as CSSProperties}>
                      {t(RARITY_META[tier].labelKey)}
                      <span className="font-pk-mono tabular-nums text-pk-surface-300">{counts[tier]}</span>
                    </li>
                  ))}
              </ul>
            </div>

            {rest.length === 0 ? null : grid.length === 0 ? (
              <p className="m-0 rounded-xl bg-white/[0.02] p-6 text-center text-[0.8125rem] text-pk-surface-400">
                {t("home.spawns.gridEmptyFilter")}
              </p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2">
                {grid.slice(0, GRID_LIMIT).map(({ s, tier }, i) => (
                  <SpawnTile key={spawnKey(s)} spawn={s} tier={tier} index={i} status={getPokemonStatus(s.dex, s.form || "base")} />
                ))}
              </div>
            )}

            {spawns.length > GRID_LIMIT + 1 && (
              <Link href="/smartrotom/pokedex/spawns" className="dex-link dex-focus inline-flex items-center gap-1 self-start rounded text-xs">
                {t("home.spawns.viewAll", { count: spawns.length })}
                <ArrowRightIcon className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function spotValues(spot: PlayerSpot) {
  return { world: worldName(spot.world), x: Math.round(spot.x), y: Math.round(spot.y), z: Math.round(spot.z) }
}

/** `minecraft:the_nether` → `the nether`. The id is all the mod gives us; no catalogue to translate it. */
function worldName(world: string): string {
  return world.replace(/^[a-z0-9_.-]+:/i, "").replace(/_/g, " ")
}

function CountdownButton({ seconds, busy, onClick }: { seconds: number | null; busy: boolean; onClick: () => void }) {
  const t = useTranslations("pokedex")
  const total = SPAWN_REFRESH_MS / 1000
  const r = 16
  const c = 2 * Math.PI * r
  const frac = seconds === null ? 0 : Math.min(1, seconds / total)
  const label = seconds === null ? t("home.spawns.refreshNow") : t("home.spawns.refreshAria", { seconds })
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={label}
      title={label}
      className="dex-countdown dex-focus rounded-full text-pk-surface-200 transition-colors hover:text-pk-surface-50 disabled:cursor-progress"
    >
      <svg viewBox="0 0 38 38" className="dex-countdown-ring" aria-hidden="true">
        <circle className="dex-countdown-track" cx="19" cy="19" r={r} fill="none" strokeWidth="3" />
        <circle
          className="dex-countdown-arc"
          cx="19"
          cy="19"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
        />
      </svg>
      {busy || seconds === null ? (
        <RefreshCwIcon className={`h-3.5 w-3.5 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
      ) : (
        <span className="font-pk-mono text-xs font-bold tabular-nums" aria-hidden="true">
          {seconds}
        </span>
      )}
    </button>
  )
}

function Spotlight({
  spawn,
  tier,
  types,
  status,
  sample,
}: {
  spawn: PossibleSpawn
  tier: RarityTier
  types: string[]
  status: PokedexStatus
  /** Placeholder list (not in game): every rate is made up, so no rarity claim and no %. */
  sample: boolean
}) {
  const t = useTranslations("pokedex")
  const unseen = status === PokedexStatus.UNSEEN
  const meta = RARITY_META[tier]
  const form = spawn.form || "base"
  const name = spawnLabel(t, spawn, unseen)
  const blurb =
    status === PokedexStatus.UNSEEN
      ? t("home.spawns.spotlightUnseen")
      : status === PokedexStatus.SEEN
        ? t("home.spawns.spotlightSeen")
        : status === PokedexStatus.SHINY
          ? t("home.spawns.spotlightShiny")
          : t("home.spawns.spotlightCaught")

  return (
    <article className="dex-stage flex flex-col" data-unseen={unseen} aria-labelledby="dex-spotlight-name">
      <div className="relative flex items-start justify-between gap-3 p-4 pb-0">
        <span className="inline-flex items-center gap-2 rounded-full bg-black/30 px-3 py-1 text-xs font-bold text-pk-surface-50 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)] backdrop-blur-sm">
          {!sample && <Crown className="h-3.5 w-3.5 text-[#facc15]" aria-hidden="true" />}
          {sample ? t("home.spawns.spotlightEyebrowSample") : t("home.spawns.spotlightEyebrow")}
        </span>
        {!sample && (
          <div className="flex flex-col items-end gap-2">
            <span className="dex-tier-pill" style={{ "--tier": meta.fg } as CSSProperties}>
              {t(meta.labelKey)}
            </span>
            <span className="font-pk-display text-[1.5rem] font-bold leading-none tabular-nums text-pk-surface-50 [text-shadow:0_2px_12px_rgba(0,0,0,0.45)]">
              <span className="sr-only">{t("home.spawns.chance")}: </span>
              {formatPercentage(spawn.percentage)}
              <span className="ml-0.5 text-[0.875rem] font-bold text-pk-surface-200">%</span>
            </span>
          </div>
        )}
      </div>

      <div className="relative h-[11.5rem] shrink-0" aria-hidden="true">
        <div className="dex-disc" style={{ left: "50%", top: "62%", width: "22rem", transform: "translate(-50%, -50%)" }}>
          <div className="dex-sweep" />
        </div>
        <span className="dex-blip" style={{ left: "22%", top: "30%" }} />
        <span className="dex-blip" style={{ right: "18%", top: "58%", animationDelay: "1.1s" }} />
        <div className="dex-stage-floor" />
        <div className="dex-stage-sprite">
          <div className="dex-bob">
            <PokemonSprite id={spawn.dex} form={form} palette={spawn.palette || "none"} width={136} height={136} hide={true} />
          </div>
        </div>
      </div>

      <div className="relative mt-auto flex flex-col gap-3 rounded-b-[18px] bg-[linear-gradient(180deg,rgba(5,8,14,0.15),rgba(5,8,14,0.72))] p-4 pt-3 backdrop-blur-[2px]">
        <div className="min-w-0">
          <span className="font-pk-mono text-xs text-pk-surface-300">
            {t("hero.dexNumber", { dex: String(spawn.dex).padStart(4, "0") })}
          </span>
          <h3 id="dex-spotlight-name" className="m-0 truncate font-pk-display text-[1.625rem] font-bold leading-tight tracking-tight text-pk-surface-50">
            {name}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!unseen && types.map((type) => <TypeChip key={type} type={type} size="sm" />)}
          <StatusPill status={PILL_STATUS[status]} size="sm" showDot={false} />
        </div>
        <p className="m-0 text-[0.78125rem] leading-snug text-pk-surface-200">{blurb}</p>
        <Link href={`/smartrotom/pokedex/entrada/${spawn.dex}/${form}`} className="dex-btn-primary dex-focus self-start">
          {t("home.spawns.spotlightOpen")}
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}

function RadarState({
  title,
  body,
  icon: Icon,
  action,
  idle,
  skeleton = false,
}: {
  title: string
  body: string
  icon?: IconGlyph
  action?: ReactNode
  idle: boolean
  skeleton?: boolean
}) {
  return (
    <div className="grid items-center gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
      <div className="relative mx-auto aspect-square w-full max-w-[15rem]" aria-hidden="true">
        <div className="dex-disc" data-idle={idle} style={{ inset: 0, width: "100%" }}>
          <div className="dex-sweep" />
        </div>
        {!idle && (
          <>
            <span className="dex-blip" style={{ left: "30%", top: "28%" }} />
            <span className="dex-blip" style={{ left: "64%", top: "60%", animationDelay: ".9s" }} />
          </>
        )}
        <div
          className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-pk-surface-200 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]"
          style={{ background: "color-mix(in oklab, var(--pk-accent, #fb923c) 18%, rgba(5,8,14,0.85))" }}
        >
          {Icon ? <Icon className="h-6 w-6" /> : <PokeballIcon size={26} color="currentColor" />}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <h3 className="m-0 font-pk-display text-[1.25rem] font-bold tracking-tight text-pk-surface-50">{title}</h3>
          <p className="m-0 mt-1 max-w-[34rem] text-[0.84375rem] leading-relaxed text-pk-surface-300">{body}</p>
        </div>
        {action && <div className="flex">{action}</div>}
        {skeleton && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="dex-skel h-[6.5rem]" style={{ animationDelay: `${i * 90}ms` }} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
