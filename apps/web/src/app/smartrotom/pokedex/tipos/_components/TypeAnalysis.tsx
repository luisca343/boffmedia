"use client"
import { useMemo } from "react"
import { useTranslations } from "next-intl"
import { TypeChip } from "../../_components/ui"
import { coverageOf, defenceOf, groupByMultiplier, tone } from "../_utils/effectiveness"

const DEFENCE = [
  { m: 4, key: "eff_super_weak" },
  { m: 2, key: "eff_weak" },
  { m: 0.5, key: "eff_resistant" },
  { m: 0.25, key: "eff_very_resistant" },
  { m: 0, key: "eff_immune" },
]
const ATTACK = [
  { m: 2, key: "chart_super_effective" },
  { m: 0.5, key: "chart_not_effective" },
  { m: 0, key: "chart_no_effect" },
]

/**
 * The chosen typing from both sides: what hurts it when it defends, and what it hits hard with
 * moves of its own types. Only the multipliers that have types in them are listed; neutral
 * matchups collapse into one quiet line, so a mono type does not show a column of empty bands.
 */
export default function TypeAnalysis({ types }: { types: string[] }) {
  const t = useTranslations("pokedex")
  const defence = useMemo(() => defenceOf(types), [types])
  const coverage = useMemo(() => coverageOf(types), [types])

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Side
        id="tipos-def"
        title={t("tipos.defTitle")}
        desc={t("tipos.defDesc")}
        map={defence}
        rows={DEFENCE}
      />
      <Side
        id="tipos-atk"
        title={t("tipos.atkTitle")}
        desc={types.length > 1 ? t("tipos.atkDescDual") : t("tipos.atkDesc")}
        map={coverage}
        rows={ATTACK}
      />
    </div>
  )
}

function Side({ id, title, desc, map, rows }: { id: string; title: string; desc: string; map: Record<string, number>; rows: { m: number; key: string }[] }) {
  const t = useTranslations("pokedex")
  const groups = groupByMultiplier(map, rows.map((r) => r.m))
  const neutral = groupByMultiplier(map, [1])[0]?.types ?? []

  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3 rounded-xl bg-white/[0.02] p-4 ring-1 ring-inset ring-white/[0.06] sm:p-5">
      <header className="flex flex-col gap-0.5">
        <h2 id={id} className="m-0 font-pk-display text-[1.0625rem] font-bold tracking-tight text-pk-surface-50">
          {title}
        </h2>
        <p className="m-0 text-[0.8125rem] text-pk-surface-400">{desc}</p>
      </header>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {groups.map(({ m, types }) => {
          const tn = tone(m)
          const row = rows.find((r) => r.m === m)!
          return (
            <li key={m} className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-3 rounded-lg p-2" style={{ background: `color-mix(in oklab, ${tn.bg} 45%, transparent)` }}>
              <span className="grid h-12 place-items-center rounded-md text-[1.125rem] font-bold tabular-nums" style={{ background: tn.bg, color: tn.fg }}>
                ×{tn.glyph}
              </span>
              <span className="flex min-w-0 flex-col gap-1.5 py-0.5">
                <span className="text-[0.8125rem] font-semibold" style={{ color: tn.fg }}>
                  {t(row.key)}
                  <span className="ml-1.5 font-normal text-pk-surface-400">· {types.length}</span>
                </span>
                <span className="flex flex-wrap gap-1">
                  {types.map((tp) => (
                    <TypeChip key={tp} type={tp} size="md" />
                  ))}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
      {neutral.length > 0 && (
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1.5 px-2 text-[0.8125rem] text-pk-surface-400">
          {t("tipos.neutral", { count: neutral.length })}
          <span className="flex flex-wrap gap-1 opacity-70">
            {neutral.map((tp) => (
              <TypeChip key={tp} type={tp} size="sm" showLabel={false} />
            ))}
          </span>
        </p>
      )}
    </section>
  )
}
