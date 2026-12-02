"use client"

import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import { useTranslations } from "next-intl"
import { TrophyIcon } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useBoffSession } from "@/services/useBoffSession"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { TYPE_COLORS, TYPE_LABEL_KEYS } from "../_utils/typeColors"
import type { DexBreakdown, GenStat, TypeStat } from "../_hooks/useDexBreakdown"
import { TypeGlyph } from "./ui"

const LIST = "/smartrotom/pokedex/entrada"
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0)

/**
 * The player's dex broken down by generation and by type — the depth the sidebar
 * ring does not have. Each generation and type links to the Pokémon list filtered
 * to it. No outer card: the section sits on the page; the generation and type cards
 * are the containers.
 */
export function DexCollection({ breakdown }: { breakdown: DexBreakdown | null }) {
  const t = useTranslations("pokedex")
  const { status } = useBoffSession()
  const uuid = useRotomUuid()
  const { pokedexData, isLoading, error } = usePokedexData()
  const signedOut = status === "unauthenticated" || (status === "authenticated" && !uuid)
  const failed = !pokedexData && Boolean(error) && !isLoading

  return (
    <section className="dex-home-section flex flex-col gap-6 xl:pt-4" aria-labelledby="dex-collection-title">
      <div className="dex-panel-head">
        <h2 id="dex-collection-title" className="m-0 font-pk-display text-[1.0625rem] font-bold tracking-tight text-pk-surface-50">
          {t("home.collection.title")}
        </h2>
        {breakdown && <Highlights breakdown={breakdown} />}
      </div>

      {signedOut || failed ? (
        <p className="m-0 rounded-xl bg-white/[0.02] p-6 text-center text-[0.8125rem] text-pk-surface-400">
          {signedOut ? t("sidebar.progressSignedOut") : t("sidebar.progressUnavailable")}
        </p>
      ) : !breakdown ? (
        <CollectionSkeleton />
      ) : (
        <>
          <GenGrid gens={breakdown.gens} />
          <TypeGrid types={breakdown.types} />
        </>
      )}
    </section>
  )
}

function Highlights({ breakdown }: { breakdown: DexBreakdown }) {
  const t = useTranslations("pokedex")
  const gensDone = breakdown.gens.filter((g) => g.total > 0 && g.caught >= g.total).length
  const typesHit = breakdown.types.filter((s) => s.caught > 0).length
  return (
    <ul className="m-0 flex list-none flex-wrap items-baseline gap-x-4 gap-y-1 p-0 text-[0.8125rem] text-pk-surface-400">
      <Stat label={t("home.collection.statShiny")} value={breakdown.shiny} />
      <Stat label={t("home.collection.statGens")} value={`${gensDone}/${breakdown.gens.length}`} />
      <Stat label={t("home.collection.statTypes")} value={`${typesHit}/${breakdown.types.length}`} />
      {breakdown.legendary.total > 0 && (
        <Stat label={t("home.collection.statLegendary")} value={`${breakdown.legendary.caught}/${breakdown.legendary.total}`} />
      )}
    </ul>
  )
}

/** One figure in the plain inline line: the number in the readout face, then its label. */
function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <li>
      <b className="font-pk-mono text-base font-bold tabular-nums text-pk-surface-50">{value}</b> {label}
    </li>
  )
}

function regionName(t: ReturnType<typeof useTranslations>, gen: number): string | null {
  const key = `home.collection.regions.r${gen}`
  return t.has(key) ? t(key) : null
}

function GenGrid({ gens }: { gens: GenStat[] }) {
  const t = useTranslations("pokedex")
  return (
    <div className="flex flex-col gap-3">
      <SubHead title={t("home.collection.gensTitle")}>
        <Legend />
      </SubHead>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 xl:grid-cols-5">
        {gens.map((g, i) => {
          const region = regionName(t, g.gen)
          const genLabel = t("home.collection.genLabel", { gen: g.gen })
          const name = region ? `${genLabel} · ${region}` : genLabel
          const complete = g.total > 0 && g.caught >= g.total
          return (
            <li key={g.gen} className="dex-rise" style={{ "--i": i } as CSSProperties}>
              <Link
                href={`${LIST}?gen=${g.gen}`}
                className="dex-gen dex-focus h-full"
                data-complete={complete}
                aria-label={t("home.collection.genAria", { name, caught: g.caught, total: g.total, seen: g.seen })}
              >
                <span className="flex items-center gap-2">
                  <span className="text-xs text-pk-surface-400">{genLabel}</span>
                  {complete && <TrophyIcon className="h-3.5 w-3.5 text-[#facc15]" aria-hidden="true" />}
                </span>
                <span className="-mt-1 truncate font-pk-display text-[0.9375rem] font-bold tracking-tight text-pk-surface-50">
                  {region ?? t("home.collection.regionNone")}
                </span>
                <span className="dex-meter" aria-hidden="true">
                  <span className="dex-meter-seen" style={{ width: `${pct(g.seen, g.total)}%` }} />
                  <span className="dex-meter-caught" style={{ width: `${pct(g.caught, g.total)}%` }} />
                </span>
                <span className="flex items-baseline justify-between gap-2 font-pk-mono text-xs tabular-nums">
                  <span className="text-pk-surface-200">
                    <b className="font-bold text-pk-surface-50">{g.caught}</b>
                    <span className="text-pk-surface-400">/{g.total}</span>
                  </span>
                  <span style={{ color: "var(--dx-ink)" }}>{pct(g.caught, g.total)}%</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function TypeGrid({ types }: { types: TypeStat[] }) {
  const t = useTranslations("pokedex")
  const r = 15
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col gap-3">
      <SubHead title={t("home.collection.typesTitle")} />
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-6">
        {types.map((s, i) => {
          const color = TYPE_COLORS[s.type] ?? "#9fa19f"
          const label = t(TYPE_LABEL_KEYS[s.type] ?? s.type)
          const frac = s.total > 0 ? s.caught / s.total : 0
          return (
            <li key={s.type} className="dex-rise min-w-0" style={{ "--i": i + 4 } as CSSProperties}>
              <Link
                href={`${LIST}?type=${s.type}`}
                className="dex-type"
                style={{ "--t": color } as CSSProperties}
                data-done={s.total > 0 && s.caught >= s.total}
                data-empty={s.caught === 0}
                aria-label={t("home.collection.typeAria", { type: label, caught: s.caught, total: s.total })}
              >
                <span className="dex-type-ring" aria-hidden="true">
                  <svg viewBox="0 0 34 34">
                    <circle className="track" cx="17" cy="17" r={r} fill="none" strokeWidth="3" />
                    {s.caught > 0 && (
                      <circle className="arc" cx="17" cy="17" r={r} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${frac * c} ${c}`} />
                    )}
                  </svg>
                  <span className="grid h-[22px] w-[22px] place-items-center rounded-full text-white" style={{ background: color }}>
                    <TypeGlyph type={s.type} size={12} />
                  </span>
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-xs font-bold text-pk-surface-100">{label}</span>
                  <span className="font-pk-mono text-xs tabular-nums text-pk-surface-400">
                    <b className="font-bold" style={{ color: s.caught > 0 ? "var(--t)" : undefined }}>
                      {s.caught}
                    </b>
                    /{s.total}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function SubHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="m-0 font-pk text-[0.8125rem] font-normal text-pk-surface-300">{title}</h3>
      {children}
    </div>
  )
}

function Legend() {
  const t = useTranslations("pokedex")
  return (
    // Legend keys for the meter's two series (the only dots in this section).
    <span className="flex items-center gap-4 text-xs text-pk-surface-400" aria-hidden="true">
      <span className="inline-flex items-center gap-2">
        <span className="h-1.5 w-3 rounded-full" style={{ background: "var(--dx-a)" }} />
        {t("progress_captured")}
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="dex-meter-seen relative h-1.5 w-3 rounded-full" style={{ position: "relative" }} />
        {t("progress_seen")}
      </span>
    </span>
  )
}

function CollectionSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="dex-skel h-[5.5rem]" style={{ animationDelay: `${i * 70}ms` }} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-6">
        {Array.from({ length: 18 }, (_, i) => (
          <div key={i} className="dex-skel h-12" style={{ animationDelay: `${i * 40}ms` }} />
        ))}
      </div>
    </div>
  )
}
