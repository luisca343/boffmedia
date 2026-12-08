"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import type { ResolvedBox } from "../../_utils/inventory"
import { RARITY_ORDER, raritySkin, type ArRarity } from "../../_utils/rarity"
import { Button, Icon, Panel } from "../../_components/ui"

export interface BoxOddsPanelProps {
  box: ResolvedBox
  owned: number
  opening: boolean
  onOpen: () => void
  onShowInfo: () => void
}

const ladder = (odds: ResolvedBox["odds"]) =>
  [...odds].sort(
    (a, b) =>
      RARITY_ORDER.indexOf(b.rarity as ArRarity) - RARITY_ORDER.indexOf(a.rarity as ArRarity),
  )

/** Real odds: each rarity's share of the box's total weight, straight from the config. */
export function BoxOddsPanel({ box, owned, opening, onOpen, onShowInfo }: BoxOddsPanelProps) {
  const t = useTranslations("arcade")
  const empty = (box.items ?? []).length === 0
  const canOpen = owned > 0 && !empty && !opening

  return (
    <Panel tone="void">
      <div className="mb-3.5 font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-cyan">
        {t("loot.probabilities")}
      </div>

      <div className="flex flex-col gap-2">
        {ladder(box.odds).map((o) => {
          const skin = raritySkin(o.rarity)
          return (
            <div key={o.rarity}>
              <div className="mb-1 flex items-center justify-between">
                <span
                  className="font-ar-display text-[0.6875rem] uppercase tracking-[0.12em]"
                  style={{ color: skin.fg }}
                >
                  {t(skin.nameKey)}
                </span>
                <span className="font-ar-mono text-[0.6875rem] tabular-nums text-ar-ink-dim">
                  {o.pct.toFixed(1)}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={t("loot.oddsBarAria", { rarity: t(skin.nameKey), pct: o.pct.toFixed(1) })}
                aria-valuenow={Math.round(o.pct)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 overflow-hidden rounded-sm border border-white/[.06] bg-black/50"
              >
                <div
                  className="h-full rounded-sm transition-[width] duration-500"
                  style={{
                    width: `${o.pct}%`,
                    background: `linear-gradient(90deg, ${skin.fg}aa, ${skin.fg}55)`,
                    boxShadow: `0 0 10px ${skin.bd}`,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-[1.125rem] rounded-[10px] border border-white/[.06] bg-black/40 px-3.5 py-3">
        <div className="font-ar-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ar-ink-muted">
          {t("loot.inInventory")}
        </div>
        <div
          className={`mt-1.5 font-ar-display text-[1rem] leading-relaxed ${owned > 0 ? "text-ar-ink" : "text-ar-ink-muted"}`}
        >
          {owned}× {box.name}
        </div>
        {owned === 0 && (
          <p className="mt-2 font-ar text-xs leading-relaxed text-ar-ink-dim">
            {t.rich("loot.noBoxOwned", {
              streak: (chunks) => (
                <Link
                  href="/smartrotom/arcade/racha"
                  className="font-semibold text-ar-cyan underline-offset-2 hover:underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}
      </div>

      <div className="mt-3.5">
        <Button
          variant="accent"
          size="lg"
          full
          icon={<Icon.Box s={14} />}
          onClick={onOpen}
          disabled={!canOpen}
        >
          {opening ? t("loot.opening") : t("loot.openBox")}
        </Button>
      </div>

      <Button
        variant="neutral"
        size="sm"
        full
        className="mt-2.5"
        icon={<Icon.Info s={12} />}
        onClick={onShowInfo}
      >
        {t("loot.viewFullOdds")}
      </Button>

      {empty && (
        <p role="alert" className="mt-2.5 font-ar-mono text-[0.6875rem] text-ar-danger">
          {t("loot.noBoxItems")}
        </p>
      )}
    </Panel>
  )
}
