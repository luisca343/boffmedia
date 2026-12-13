"use client"

import { Fragment } from "react"
import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { usePokemonStore } from "@/stores/pokemonStore"
import { locId } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { STAT_KEYS, STAT_LABELS } from "../_utils/constants"
import { bestStats, compareMax, ivPct, statAt, statTotal, typesOf } from "../_utils/derive"
import { StatRadar } from "./StatRadar"
import { Bar, Sprite, TypeBadge } from "./ui"

export interface ComparePanelProps {
  mons: Mon[]
}

/** The best value is marked with a word, not only green; a tie marks nobody. */
function Best() {
  const t = useTranslations("pc")
  return (
    <span className="flex-none rounded-pc-pill border border-pc-green/40 px-1.5 font-pc text-[0.6875rem] font-bold leading-4 text-pc-green">
      {t("compare.best")}
    </span>
  )
}

/** Side-by-side, up to four. Everything shown is real: `stats` and `ivs`, nothing else. */
export function ComparePanel({ mons }: ComparePanelProps) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)

  const scale = compareMax(mons)
  const bestByStat = Object.fromEntries(STAT_KEYS.map((k) => [k, bestStats(mons, (p) => statAt(p.stats, k))]))
  const bestTotal = bestStats(mons, statTotal)

  return (
    <div className="min-w-0">
      <div className="flex justify-center border-b border-pc-line px-[1.125rem] pb-1 pt-4">
        <StatRadar mons={mons} />
      </div>
      <p className="border-b border-pc-line px-[1.125rem] pb-2.5 text-center text-xs text-pc-fg-muted">
        {t("compare.scale", { max: scale })}
      </p>

      <div
        className="grid"
        style={{ gridTemplateColumns: `120px repeat(${mons.length}, minmax(0, 1fr))` }}
      >
        <div />
        {mons.map((m) => {
          const p = m.pokemon
          return (
            <div key={locId(m.loc)} className="border-l border-pc-line p-3.5 text-center">
              <Sprite
                dex={p.dex}
                form={p.form}
                palette={p.palette}
                className="mx-auto h-24 w-24"
              />
              <div className="truncate text-[0.84375rem] font-bold text-pc-fg">{names.pokemonName(p)}</div>
              <div className="text-[0.6875rem] text-pc-fg-subtle">
                {t("detail.level")} {p.level} · {names.nature(p.nature)}
              </div>
              <div className="mt-1.5 flex justify-center gap-1">
                {typesOf(p, speciesByDex).map((t) => (
                  <TypeBadge key={t} type={t} size="sm" />
                ))}
              </div>
            </div>
          )
        })}

        {STAT_KEYS.map((k) => (
          <Fragment key={k}>
            <div className="flex items-center border-t border-pc-line px-3.5 py-[0.6875rem] text-xs text-pc-fg-muted">
              {STAT_LABELS[k]}
            </div>
            {mons.map((m, mi) => {
              const v = statAt(m.pokemon.stats, k)
              const isBest = bestByStat[k][mi]
              return (
                <div
                  key={locId(m.loc)}
                  className="flex items-center gap-2 border-l border-t border-pc-line px-3.5 py-[0.6875rem]"
                >
                  <span
                    className={`w-8 font-pc-mono text-[0.8125rem] font-extrabold ${isBest ? "text-pc-green" : "text-pc-fg"}`}
                  >
                    {v}
                  </span>
                  {isBest && <Best />}
                  <Bar
                    pct={Math.min(100, (v / scale) * 100)}
                    tone={isBest ? "rgb(var(--pc-green))" : "rgb(var(--pc-accent))"}
                    className="flex-1"
                  />
                </div>
              )
            })}
          </Fragment>
        ))}

        <div className="border-t border-pc-line px-3.5 py-[0.6875rem] text-xs font-bold text-pc-fg-muted">
          {t("detail.stats")}
        </div>
        {mons.map((m, mi) => {
          const total = statTotal(m.pokemon)
          return (
            <div
              key={locId(m.loc)}
              className={[
                "flex items-center gap-2 border-l border-t border-pc-line px-3.5 py-[0.6875rem] font-pc-mono font-extrabold",
                bestTotal[mi] ? "text-pc-green" : "text-pc-fg",
              ].join(" ")}
            >
              {total}
              {bestTotal[mi] && <Best />}
            </div>
          )
        })}

        <div className="border-t border-pc-line px-3.5 py-[0.6875rem] text-xs text-pc-fg-muted">{t("collection.cols.iv")}</div>
        {mons.map((m) => (
          <div
            key={locId(m.loc)}
            className="border-l border-t border-pc-line px-3.5 py-[0.6875rem] font-pc-mono font-bold text-pc-fg"
          >
            {ivPct(m.pokemon)}%
          </div>
        ))}
      </div>
    </div>
  )
}
