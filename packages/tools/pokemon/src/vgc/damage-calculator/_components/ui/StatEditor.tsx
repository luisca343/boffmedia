"use client"

import { useVgcT } from "../../../i18n";
import { calcStat, Generations } from "@smogon/calc"
import { cn } from "@boffmedia/ui/cn"
import { Icon, Input, Select } from "@boffmedia/ui"
import { DkTable, type DkColumn } from "@boffmedia/ui/datakit"
import type { CalcPokemon, StatKey, BoostKey } from "../../_types/calculator"
import { NATURES } from "../../_hooks/usePokemonData"

const GEN9 = Generations.get(9)
const STAT_KEYS: StatKey[] = ["hp", "atk", "def", "spa", "spd", "spe"]
const STAGES = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]

type BaseStats = Record<StatKey, number>

// base / stage / IV / EV / total, with a 510 (or 66 SP) budget.
export function StatEditor({
  poke,
  baseStats,
  onChange,
  useChampions = false,
}: {
  poke: CalcPokemon
  baseStats: BaseStats
  onChange: (patch: Partial<CalcPokemon>) => void
  useChampions?: boolean
}) {
  const t = useVgcT("calc.panel")
  const nature = NATURES.find((n) => n.name === poke.nature)
  const plus = nature?.plus ?? null
  const minus = nature?.minus ?? null
  const evMax = useChampions ? 32 : 252
  const evTotal = useChampions ? 66 : 510
  const total = STAT_KEYS.reduce((a, k) => a + poke.evs[k], 0)
  const over = total > evTotal

  const labels: Record<StatKey, string> = {
    hp: t("statHp"), atk: t("statAtk"), def: t("statDef"), spa: t("statSpa"), spd: t("statSpd"), spe: t("statSpe"),
  }
  const live = (k: StatKey) => {
    const ev = useChampions ? Math.floor((poke.evs[k] * 252) / 32) : poke.evs[k]
    return calcStat(GEN9, k, baseStats[k], poke.ivs[k], ev, poke.level, poke.nature)
  }
  const set = (obj: "boosts" | "ivs" | "evs", k: StatKey, v: number, lo: number, hi: number) =>
    onChange({ [obj]: { ...poke[obj], [k]: Math.min(hi, Math.max(lo, v)) } } as Partial<CalcPokemon>)

  const columns: DkColumn[] = [
    { key: "stat", label: t("colStat") },
    { key: "base", label: t("colBase") },
    { key: "stage", label: t("colStage") },
    { key: "ivs", label: t("colIvs") },
    { key: "evs", label: useChampions ? t("colSp") : t("colEvs") },
    { key: "total", label: t("colTotal"), align: "right" },
  ]
  const cellInput = "w-full px-1.5 font-mono text-12"

  return (
    <div>
      <DkTable compact columns={columns} className="border-0 bg-transparent">
        <tbody>
          {STAT_KEYS.map((k) => {
            const up = plus === k
            const down = minus === k
            const toneCls = up ? "text-ok" : down ? "text-bad" : ""
            return (
              <tr key={k}>
                <th scope="row">
                  <span className={cn("font-mono font-bold", toneCls)}>
                    {labels[k]}
                    {up ? " ▲" : down ? " ▼" : ""}
                  </span>
                </th>
                <td className="mono text-txt-muted">{baseStats[k]}</td>
                <td>
                  {k !== "hp" ? (
                    <Select
                      size="sm"
                      value={String(poke.boosts[k as BoostKey])}
                      aria-label={`${t("colStage")} ${labels[k]}`}
                      onChange={(v) => set("boosts", k, parseInt(v, 10), -6, 6)}
                      options={STAGES.map((v) => ({ value: String(v), label: v > 0 ? `+${v}` : String(v) }))}
                      className="w-full font-mono text-12"
                    />
                  ) : (
                    <span className="text-txt-dim">—</span>
                  )}
                </td>
                <td>
                  <Input
                    type="number"
                    size="sm"
                    min={0}
                    max={31}
                    value={poke.ivs[k]}
                    aria-label={`${t("colIvs")} ${labels[k]}`}
                    onChange={(e) => set("ivs", k, parseInt(e.target.value, 10) || 0, 0, 31)}
                    className={cellInput}
                  />
                </td>
                <td>
                  <Input
                    type="number"
                    size="sm"
                    min={0}
                    max={evMax}
                    step={useChampions ? 1 : 4}
                    value={poke.evs[k]}
                    aria-label={`${useChampions ? t("colSp") : t("colEvs")} ${labels[k]}`}
                    onChange={(e) => set("evs", k, parseInt(e.target.value, 10) || 0, 0, evMax)}
                    className={cn(cellInput, over && "border-bad")}
                  />
                </td>
                <td className="mono text-right">
                  <span className={cn("font-bold", toneCls)}>{live(k)}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </DkTable>
      <div
        className={cn("flex items-center gap-2 pt-1.5 font-mono text-11 leading-[1.3] text-txt-dim", over && "text-bad")}
        role={over ? "alert" : undefined}
      >
        {over && <Icon name="alert" size={13} />}
        {useChampions ? t("totalSp") : t("totalEvs")}:{" "}
        <b className={over ? "text-bad" : "text-txt-muted"}>
          {total} / {evTotal}
        </b>
        {over && <span>— {t("overBudget")}</span>}
      </div>
    </div>
  )
}
