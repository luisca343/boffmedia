import { getPokemonDefense, getPokemonCoverage } from "../../../dexUtils"
import { TypeChip } from "../../../_components/ui"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { formatMultiplier } from "../../../tipos/_utils/effectiveness"

interface TypeEffectivenessSectionProps {
  type1?: string
  type2?: string
}

// Colour lives only on the multiplier, never on the row: red = takes/does more, green = less,
// violet = none. Neutral (×1) is the least useful fact, so it renders as compact glyphs.
const MULT_CONFIG: Record<string, { fg: string; key: string }> = {
  "4": { fg: "#f87171", key: "eff_super_weak" },
  "2": { fg: "#fb923c", key: "eff_weak" },
  "1": { fg: "#97a6bb", key: "eff_normal" },
  "0.5": { fg: "#a3e635", key: "eff_resistant" },
  "0.25": { fg: "#4ade80", key: "eff_very_resistant" },
  "0": { fg: "#c084fc", key: "eff_immune" },
}

const DEF_ORDER = ["4", "2", "1", "0.5", "0.25", "0"]
const OFF_ORDER = ["2", "1", "0.5", "0"]

function groupByMultiplier(data: Record<string, number>): Record<string, string[]> {
  const grouped: Record<string, string[]> = {}
  for (const [type, mult] of Object.entries(data)) {
    const key = String(mult)
    if (!grouped[key]) grouped[key] = []
    grouped[key].push(type)
  }
  return grouped
}

export function TypeEffectivenessSection({ type1, type2 }: TypeEffectivenessSectionProps) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const defense = groupByMultiplier(getPokemonDefense(type1!, type2))
  const coverage = groupByMultiplier(getPokemonCoverage(type1!, type2))

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-2">
      <EffColumn title={t("eff_damage_received")} sub={t("eff_by_attacker_type")} data={defense} order={DEF_ORDER} t={t} locale={locale} />
      <EffColumn title={t("eff_damage_dealt")} sub={t("eff_best_multiplier")} data={coverage} order={OFF_ORDER} t={t} locale={locale} />
    </div>
  )
}

function EffColumn({ title, sub, data, order, t, locale }: { title: string; sub: string; data: Record<string, string[]>; order: string[]; t: any; locale: string }) {
  // Empty multiplier rows are noise; ×0 stays only when something is immune.
  const rows = order.filter((mult) => MULT_CONFIG[mult] && (data[mult]?.length ?? 0) > 0)
  return (
    <section>
      <h3 className="m-0 flex flex-wrap items-baseline gap-x-2 border-b border-white/[0.08] pb-2 font-pk-display text-sm font-semibold text-pk-surface-50">
        {title}
        <span className="font-pk text-[0.75rem] font-normal text-pk-surface-500">{sub}</span>
      </h3>
      <dl className="m-0">
        {rows.map((mult) => {
          const types = data[mult]
          const cfg = MULT_CONFIG[mult]
          const neutral = mult === "1"
          return (
            <div key={mult} className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-start gap-3 border-b border-white/[0.05] py-2.5 last:border-0">
              <dt className="flex flex-col pt-0.5">
                <span className="font-pk-display text-[1.0625rem] font-bold leading-none tabular-nums" style={{ color: cfg.fg }}>
                  {formatMultiplier(Number(mult), locale)}
                </span>
                <span className="mt-1 text-[0.75rem] text-pk-surface-400">{t(cfg.key)}</span>
              </dt>
              <dd className="m-0 flex flex-wrap items-center gap-1">
                {types.map((type) => (
                  <Link
                    key={type}
                    href={`/smartrotom/pokedex/tipos?tipos=${type}`}
                    aria-label={t("showcase.typeLink", { type: t(`type_${type}`) })}
                    className="-my-[3px] inline-flex h-8 items-center rounded-[5px] hover:brightness-125"
                  >
                    <TypeChip type={type} size="sm" showLabel={!neutral} />
                  </Link>
                ))}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
