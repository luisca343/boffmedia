"use client"
import { BattleStats, Pokemon } from "@/types/Pokemon"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { statColor, totalStatColor } from "../../../_utils/dexMeta"
import { ChevronDownIcon, SettingsIcon } from "@boffmedia/ui"
import { Button, Input, inputClass } from "../../../_components/ui"
import { EXPERIENCE_GROUP_KEYS, evYieldList, experienceGroupKey } from "../_utils/entryFacts"

const STAT_LABELS: Record<string, string> = {
  hp: "stat_hp",
  attack: "stat_attack",
  defense: "stat_defense",
  specialAttack: "stat_specialattack",
  specialDefense: "stat_specialdefense",
  speed: "stat_speed",
}

// Bars share one fixed 0–255 scale (the highest base stat a Pokémon can have), so a bar's
// length means the same thing on every entry. Colour is the value band from `statColor`.
const SCALE = 255
const TICKS = [50, 100, 150, 200]
const TICK_BG = TICKS.map((v) => `linear-gradient(90deg, transparent calc(${(v / SCALE) * 100}% - 0.5px), rgba(255,255,255,.08) 0 calc(${(v / SCALE) * 100}% + 0.5px), transparent 0)`).join(",")

const NATURE_MULT = { neutral: 1, positive: 1.1, negative: 0.9 } as const

// unslop-anything-ignore tracked-caps-label (Pokédex chart: table column headers keep small caps)
const headCls = "font-pk-mono text-[0.6875rem] uppercase tracking-[0.08em] text-pk-surface-500"

function calcStat(base: number, level: number, iv: number, ev: number, isHP: boolean, nature = 1): number {
  if (isHP) return Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100 + level + 10)
  return Math.floor((((2 * base + iv + Math.floor(ev / 4)) * level) / 100 + 5) * nature)
}

const KNOWN_EXP: readonly string[] = EXPERIENCE_GROUP_KEYS

/** Entrenamiento: what it gives when beaten and how it levels. A missing field says «Sin datos», never a guess. */
function Training({ pokemon, formIndex }: { pokemon: Pokemon; formIndex: number }) {
  const t = useTranslations("pokedex")
  const form = pokemon.forms[formIndex]
  const base = pokemon.forms[0]
  const evs = evYieldList(form?.evYields ?? base?.evYields)
  const expKey = experienceGroupKey(form?.experienceGroup ?? base?.experienceGroup)
  const friendship = form?.spawn?.baseFriendship ?? base?.spawn?.baseFriendship
  const baseExp = form?.spawn?.baseExp ?? base?.spawn?.baseExp
  const noData = t("noData")
  const num = (n: number | undefined) => (typeof n === "number" ? <span className="tabular-nums">{n}</span> : noData)
  return (
    <section aria-labelledby="entry-training" className="mt-5 border-t border-white/[0.06] pt-4">
      <h3 id="entry-training" className="m-0 mb-3 text-[0.8125rem] font-semibold text-pk-tx-2">
        {t("training.title")}
      </h3>
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-x-8 gap-y-4">
        <div className="flex flex-col gap-1">
          <dt className="text-[12px] text-pk-tx-3">{t("training.evs")}</dt>
          <dd className="m-0 text-[0.9375rem] font-semibold text-pk-tx-1">
            {evs === null ? noData : evs.length === 0 ? t("training.evNone") : evs.map((e) => t("training.evPlus", { value: e.value, stat: t(`evStat.${e.stat}`) })).join(" · ")}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-[12px] text-pk-tx-3">{t("training.curve")}</dt>
          <dd className="m-0 text-[0.9375rem] font-semibold text-pk-tx-1">{expKey === null ? noData : KNOWN_EXP.includes(expKey) ? t(`expGroup.${expKey}`) : expKey}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-[12px] text-pk-tx-3">{t("training.friendship")}</dt>
          <dd className="m-0 text-[0.9375rem] font-semibold text-pk-tx-1">{num(friendship)}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-[12px] text-pk-tx-3">{t("training.exp")}</dt>
          <dd className="m-0 text-[0.9375rem] font-semibold text-pk-tx-1">{num(baseExp)}</dd>
        </div>
      </dl>
    </section>
  )
}

export function StatsTable({ pokemon, formIndex }: { pokemon: Pokemon; formIndex: number }) {
  const t = useTranslations("pokedex")
  const [calcOpen, setCalcOpen] = useState(false)
  const [level, setLevel] = useState(100)
  const [iv, setIv] = useState(31)
  const [ev, setEv] = useState(252)
  const [nature, setNature] = useState<"neutral" | "positive" | "negative">("neutral")

  const rank = pokemon.forms[formIndex].rank || pokemon.forms[0].rank
  const stats = (pokemon.forms[formIndex].battleStats ? pokemon.forms[formIndex].battleStats : pokemon.forms[0].battleStats) as BattleStats
  if (!stats) return <p className="text-pk-surface-300">{t("stats_not_available")}</p>

  const statTotal = Object.values(stats).reduce((acc, val) => acc + val, 0)
  const cols = calcOpen
    ? "grid-cols-[4.75rem_2.25rem_minmax(0,1fr)_2.75rem_2.75rem_3rem] sm:grid-cols-[6.5rem_2.75rem_minmax(0,1fr)_3.5rem_3.5rem_3.5rem]"
    : "grid-cols-[4.75rem_2.25rem_minmax(0,1fr)_2.75rem_2.75rem] sm:grid-cols-[6.5rem_2.75rem_minmax(0,1fr)_3.5rem_3.5rem]"

  return (
    <div className="flex w-full flex-col">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[20rem] border-collapse">
          <caption className="sr-only">{t("entrada_base_stats")}</caption>
          <thead>
            <tr className={`grid ${cols} items-end gap-x-3 border-b border-white/[0.06] pb-2`}>
              <th scope="col" className={`${headCls} text-left font-normal`}>{t("stats_stat")}</th>
              <th scope="col" className={`${headCls} text-right font-normal`}>{t("stats_base")}</th>
              <th scope="col" className={`${headCls} flex justify-between font-normal`} aria-hidden="true">
                <span>0</span>
                <span>{SCALE}</span>
              </th>
              <th scope="col" className={`${headCls} text-right font-normal`}>{t("stats_min_lv50")}</th>
              <th scope="col" className={`${headCls} text-right font-normal`}>{t("stats_max_lv100")}</th>
              {calcOpen && <th scope="col" className={`${headCls} text-right font-normal text-pk-surface-300`}>{t("stats_calc_column")}</th>}
            </tr>
          </thead>
          <tbody>
            {Object.entries(stats).map(([stat, statValue]) => {
              const isHP = stat.toLowerCase() === "hp"
              const min50 = calcStat(statValue, 50, 0, 0, isHP, 0.9)
              const max100 = calcStat(statValue, 100, 31, 252, isHP, 1.1)
              const calc = calcStat(statValue, level, iv, ev, isHP, NATURE_MULT[nature])
              const band = statColor(statValue)
              return (
                <tr key={stat} className={`grid ${cols} items-center gap-x-3 border-b border-white/[0.04] py-2 last:border-0`}>
                  <th scope="row" className="text-left text-[0.8125rem] font-medium text-pk-surface-200">{t(STAT_LABELS[stat] ?? stat)}</th>
                  <td className="text-right font-pk-mono text-[0.9375rem] font-semibold tabular-nums text-pk-surface-50">{statValue}</td>
                  <td aria-hidden="true">
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-white/[0.04]" style={{ backgroundImage: TICK_BG }}>
                      <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min((statValue / SCALE) * 100, 100)}%`, background: band }} />
                    </div>
                  </td>
                  <td className="text-right font-pk-mono text-xs tabular-nums text-pk-surface-400">{min50}</td>
                  <td className="text-right font-pk-mono text-xs tabular-nums text-pk-surface-200">{max100}</td>
                  {calcOpen && <td className="text-right font-pk-mono text-xs font-semibold tabular-nums text-pk-surface-50">{calc}</td>}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className={`grid ${cols} items-center gap-x-3 border-t border-white/[0.1] pt-2.5`}>
              <th scope="row" className={`${headCls} text-left font-normal`}>{t("stats_total")}</th>
              <td className="text-right font-pk-display text-[1.0625rem] font-bold tabular-nums" style={{ color: totalStatColor(statTotal) }}>
                {statTotal}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {rank && (
        <p className="m-0 mt-3 flex flex-wrap items-baseline gap-x-2 border-t border-white/[0.06] pt-3 text-[0.8125rem] text-pk-surface-300">
          <b className="font-semibold text-pk-surface-50">Ficus Ranking</b>
          <span>{rank.ranking > 0 ? t("hero.rankingPosition", { rank: rank.ranking }) : t("hero.unranked")}</span>
          {rank.tier?.[0] ? <span className="font-pk-mono text-pk-warning">{rank.tier[0]}</span> : null}
        </p>
      )}

      <Training pokemon={pokemon} formIndex={formIndex} />

      <div className="mt-4 border-t border-white/[0.06]">
        <Button
          variant="ghost"
          size="md"
          block
          className="mt-1 !justify-between"
          onClick={() => setCalcOpen((o) => !o)}
          aria-expanded={calcOpen}
        >
          <span className="inline-flex items-center gap-2">
            <SettingsIcon className="h-3.5 w-3.5" />
            {t("stats_calculator")}
            <span className="font-normal text-pk-surface-500">{t("stats_calc_hint")}</span>
          </span>
          <ChevronDownIcon aria-hidden="true" className="h-3.5 w-3.5 transition-transform" style={{ transform: calcOpen ? "rotate(180deg)" : "none" }} />
        </Button>
        {calcOpen && (
          <div className="grid grid-cols-2 gap-3 pb-2 md:grid-cols-4">
            <label className="flex flex-col gap-1">
              <span className={headCls}>{t("stats_level")}</span>
              <Input size="sm" type="number" min={1} max={100} value={level} onChange={(e) => setLevel(Math.min(100, Math.max(1, +e.target.value || 1)))} className="font-pk-mono" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={headCls}>IVs</span>
              <Input size="sm" type="number" min={0} max={31} value={iv} onChange={(e) => setIv(Math.min(31, Math.max(0, +e.target.value || 0)))} className="font-pk-mono" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={headCls}>EVs</span>
              <Input size="sm" type="number" min={0} max={252} step={4} value={ev} onChange={(e) => setEv(Math.min(252, Math.max(0, +e.target.value || 0)))} className="font-pk-mono" />
            </label>
            <label className="flex flex-col gap-1">
              <span className={headCls}>{t("stats_nature")}</span>
              <select value={nature} onChange={(e) => setNature(e.target.value as keyof typeof NATURE_MULT)} className={inputClass("sm")}>
                <option value="neutral">{t("stats_neutral")}</option>
                <option value="positive">{t("stats_positive")}</option>
                <option value="negative">{t("stats_negative")}</option>
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
