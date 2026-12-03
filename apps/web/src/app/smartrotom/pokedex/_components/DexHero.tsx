"use client"

import Link from "next/link"
import { useEffect, useState, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { ArrowRightIcon, Play } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus, PILL_STATUS } from "../dexUtils"
import { RARITY_META } from "../_utils/dexMeta"
import { classifyRarity, formatPercentage, spawnKey, spawnLabel } from "../_utils/spawnRarity"
import { generationLabel, regionName } from "../_utils/generation"
import type { DexBreakdown } from "../_hooks/useDexBreakdown"
import type { SpawnFeed } from "../_hooks/useLiveSpawns"
import type { PossibleSpawn } from "./PossibleSpawns"
import { HubTopbar } from "./HubTopbar"
import { HeroModel } from "./HeroModel"
import { StatusPill, TypeChips } from "./ui"

const ROTATE_MS = 8000
const INDEX = "/smartrotom/pokedex/entrada"
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0)

/**
 * The full-bleed landing hero. The rarest Pokémon around the player is the headline: its name
 * at display size on the left, its animated 3D model on a radar stage on the right (the page
 * accent follows its type). The search is the primary action, under the name. A strip of
 * regions closes the hero: the player's progress per region, each a doorway into the index.
 * The visible "Pokédex" title is the nav's brand; the h1 is for assistive tech.
 */
export function DexHero({
  breakdown,
  feed,
  showcase,
  index,
  onIndex,
  typesOf,
  onRefresh,
  signedOut,
}: {
  breakdown: DexBreakdown | null
  feed: SpawnFeed
  /** Up to five spawns, rarest first. */
  showcase: PossibleSpawn[]
  index: number
  onIndex: (i: number) => void
  typesOf: (spawn: PossibleSpawn) => string[]
  onRefresh: () => void
  signedOut: boolean
}) {
  const t = useTranslations("pokedex")

  return (
    <section className="dex-hero" aria-labelledby="dex-hero-title">
      <h1 id="dex-hero-title" className="sr-only">
        {t("home.masthead.title")}
      </h1>
      <div className="dex-hero-rings" aria-hidden="true" />
      <div className="relative mx-auto flex w-full max-w-[110rem] flex-col gap-10 px-5 pb-10 pt-4 sm:px-10 lg:pb-12 2xl:px-16">
        <Showcase feed={feed} showcase={showcase} index={index} onIndex={onIndex} typesOf={typesOf} onRefresh={onRefresh} />
        <Regions breakdown={breakdown} signedOut={signedOut} />
      </div>
    </section>
  )
}

function Showcase({
  feed,
  showcase,
  index,
  onIndex,
  typesOf,
  onRefresh,
}: {
  feed: SpawnFeed
  showcase: PossibleSpawn[]
  index: number
  onIndex: (i: number) => void
  typesOf: (spawn: PossibleSpawn) => string[]
  onRefresh: () => void
}) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const [held, setHeld] = useState(false)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const n = showcase.length

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduced(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    if (n < 2 || held || paused || reduced) return
    const id = window.setTimeout(() => onIndex((index + 1) % n), ROTATE_MS)
    return () => window.clearTimeout(id)
  }, [n, index, held, paused, reduced, onIndex])

  const spawn = showcase[index % Math.max(n, 1)]
  const sample = feed.state === "ready" && feed.sample
  const search = (
    <div className="w-full max-w-[44rem]">
      <HubTopbar onRefresh={onRefresh} />
    </div>
  )

  if (feed.state === "loading" || !spawn) {
    return (
      <div className="dex-hero-grid">
        <div className="flex min-w-0 flex-col gap-6">
          <p className="m-0 font-pk-display text-[clamp(2.25rem,5vw,4rem)] font-bold leading-[0.95] tracking-tight text-pk-surface-50">
            {feed.state === "loading" ? t("home.spawns.statusScanning") : t("home.hero.quietTitle")}
          </p>
          <p className="m-0 max-w-[34rem] text-base leading-relaxed text-pk-surface-200">{t("home.hero.tagline")}</p>
          {search}
        </div>
        <div className="dex-hero-stage" aria-hidden="true">
          <div className="dex-disc" data-idle={feed.state !== "loading"} style={{ left: "50%", top: "58%", width: "150%", transform: "translate(-50%, -50%)" }}>
            <div className="dex-sweep" />
          </div>
        </div>
      </div>
    )
  }

  const form = spawn.form || "base"
  const status = getPokemonStatus(spawn.dex, form)
  const unseen = status === PokedexStatus.UNSEEN
  const name = spawnLabel(t, spawn, unseen)
  const meta = RARITY_META[classifyRarity(spawn.percentage)]
  const types = typesOf(spawn)

  return (
    <div
      className="dex-hero-grid"
      role="group"
      aria-roledescription={t("home.hero.showcaseRole")}
      aria-label={t("home.hero.showcaseAria")}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div key={`t-${spawnKey(spawn)}`} className="dex-show-in flex min-w-0 flex-col gap-3" aria-live={held || paused || reduced ? "polite" : "off"}>
          <span className="flex flex-wrap items-center gap-2 text-[0.8125rem] font-semibold text-pk-surface-200">
            {sample ? (
              <span className="dex-chip" title={t("home.spawns.sampleHint")}>
                {t("home.spawns.sampleChip")}
              </span>
            ) : (
              <span className="dex-live-led" aria-hidden="true" />
            )}
            {t("home.hero.kicker")}
          </span>
          <Link href={`${INDEX}/${spawn.dex}/${form}`} className="dex-hero-name dex-focus rounded-md">
            {name}
          </Link>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-pk-mono text-sm tabular-nums text-pk-surface-300">#{String(spawn.dex).padStart(4, "0")}</span>
            {!unseen && <TypeChips types={types} size="sm" />}
            <StatusPill status={PILL_STATUS[status]} size="sm" showDot={false} />
            {!sample && (
              <span className="text-[0.8125rem]">
                <b style={{ color: meta.fg } as CSSProperties}>{t(meta.labelKey)}</b>{" "}
                <span className="font-pk-mono tabular-nums text-pk-surface-200">{formatPercentage(spawn.percentage)}%</span>
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`${INDEX}/${spawn.dex}/${form}`} className="dex-btn-primary dex-focus">
            {t("home.spawns.spotlightOpen")}
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
          {n > 1 && (
            <div className="flex items-center gap-1">
              {!reduced && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? t("home.hero.play") : t("home.hero.pause")}
                  title={paused ? t("home.hero.play") : t("home.hero.pause")}
                  className="dex-focus grid h-8 w-8 place-items-center rounded-full text-pk-surface-300 hover:text-pk-surface-50"
                >
                  {paused ? (
                    <Play className="h-3.5 w-3.5" />
                  ) : (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                      <rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor" />
                      <rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor" />
                    </svg>
                  )}
                </button>
              )}
              {showcase.map((s, i) => (
                <button
                  key={spawnKey(s)}
                  type="button"
                  onClick={() => onIndex(i)}
                  aria-label={t("home.hero.showcaseDot", { n: i + 1, total: n })}
                  aria-current={i === index ? "true" : undefined}
                  className="dex-show-dot dex-focus"
                />
              ))}
            </div>
          )}
        </div>
        {search}
      </div>

      <div className="dex-hero-stage" aria-hidden="true">
        <div className="dex-disc" style={{ left: "50%", top: "62%", width: "170%", transform: "translate(-50%, -50%)" }}>
          <div className="dex-sweep" />
        </div>
        <span className="dex-blip" style={{ left: "18%", top: "30%" }} />
        <span className="dex-blip" style={{ right: "14%", top: "58%", animationDelay: "1.1s" }} />
        <div className="dex-stage-floor" />
        <div className="dex-hero-stage-model">
          <HeroModel dex={spawn.dex} form={form} palette={spawn.palette || "none"} name={name} revealed={!unseen} playing={!reduced && !paused} />
        </div>
      </div>
    </div>
  )
}

/**
 * One cell per region: its name, the player's share caught and a meter (species), the forms
 * count under it. Signed out the cells still link into the index, with species totals only.
 */
function Regions({ breakdown, signedOut }: { breakdown: DexBreakdown | null; signedOut: boolean }) {
  const t = useTranslations("pokedex")
  if (!breakdown) {
    return <div className="dex-skel h-[4.75rem] w-full" aria-hidden="true" />
  }
  const mine = !signedOut
  return (
    <nav aria-label={t("home.hero.regionsAria")} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="m-0 text-[0.9375rem] font-semibold text-pk-surface-100">{mine ? t("home.hero.regionsTitle") : t("home.hero.regionsTitleOut")}</h2>
        {mine && (
          <p className="m-0 text-[0.8125rem] text-pk-surface-300">
            {t.rich("home.hero.totals", {
              species: breakdown.species.caught,
              speciesTotal: breakdown.species.total,
              forms: breakdown.forms.caught,
              formsTotal: breakdown.forms.total,
              shiny: breakdown.shiny,
              b: (chunks) => <b className="dex-figure text-pk-surface-50">{chunks}</b>,
            })}
          </p>
        )}
      </div>
      <ul className="dex-regions m-0 list-none p-0">
        {breakdown.gens.map((g) => {
          const share = pct(g.caught, g.total)
          return (
            <li key={g.gen}>
              <Link href={`${INDEX}?gen=${g.gen}`} className="dex-region dex-focus" data-done={mine && g.total > 0 && g.caught >= g.total}>
                <span className="truncate text-[0.8125rem] font-semibold text-pk-surface-50">{regionName(t, g.gen) ?? generationLabel(t, g.gen)}</span>
                {mine ? (
                  <>
                    <span className="dex-figure text-[1.375rem] leading-none text-pk-surface-50">
                      {share}
                      <span className="text-[0.75rem] text-pk-surface-300">%</span>
                    </span>
                    <span className="dex-meter" aria-hidden="true">
                      <span className="dex-meter-caught" style={{ width: `${share}%` }} />
                    </span>
                    <span className="font-pk-mono text-[0.6875rem] tabular-nums text-pk-surface-400">
                      {t("home.hero.regionForms", { caught: g.forms.caught, total: g.forms.total })}
                    </span>
                  </>
                ) : (
                  <span className="font-pk-mono text-[0.75rem] tabular-nums text-pk-surface-300">{t("home.hero.regionSpecies", { total: g.total })}</span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
