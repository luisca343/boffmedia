"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import type { OpenLootBoxResponseDto } from "@boffmedia/shared"
import { getItemName } from "@/lib/intlUtils"
import { ItemImage } from "@/lib/ItemImage"
import { RARITY_ORDER, raritySkin, type ArRarity } from "../../_utils/rarity"
import { Button, Icon, Panel } from "../../_components/ui"

export interface OpenAllSummaryProps {
  /** Every box the loop opened before it finished or stopped. */
  opened: OpenLootBoxResponseDto[]
  /** The generic message for the failure that stopped the loop, if one did. */
  errorMessage: string | null
  /** Boxes of this kind still unopened, so the player knows what is left. */
  remaining: number
  onClose: () => void
}

interface Row {
  key: string
  id: string
  type: string
  data: string
  units: number
}

/** What Abrir todas won, grouped by rarity with the rarest first. */
export function OpenAllSummary({ opened, errorMessage, remaining, onClose }: OpenAllSummaryProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()

  const groups = useMemo(() => {
    const byRarity = new Map<ArRarity, Map<string, Row>>()
    for (const res of opened) {
      const item = res.item
      if (!item) continue
      const rarity = (item.rarity ?? "common") as ArRarity
      const rows = byRarity.get(rarity) ?? new Map<string, Row>()
      const key = `${item.type}:${item.id}`
      const row = rows.get(key) ?? { key, id: item.id, type: item.type, data: item.data || item.id, units: 0 }
      row.units += item.amount && item.amount > 0 ? item.amount : 1
      rows.set(key, row)
      byRarity.set(rarity, rows)
    }
    return [...RARITY_ORDER]
      .reverse()
      .filter((r) => byRarity.has(r))
      .map((r) => ({ rarity: r, rows: [...(byRarity.get(r) as Map<string, Row>).values()] }))
  }, [opened])

  return (
    <Panel tone="void" className="mb-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-ar-display text-[0.8125rem] text-ar-ink">
          {t("cajas.summary.title", { count: opened.length })}
        </h2>
        <Button variant="neutral" size="sm" icon={<Icon.X s={12} />} onClick={onClose}>
          {t("common.close")}
        </Button>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="mb-3 rounded-[10px] border border-ar-danger/40 bg-ar-danger/[.08] p-3 font-ar text-[0.8125rem] leading-relaxed text-ar-danger"
        >
          {errorMessage} {t("cajas.summary.stopped")}
        </p>
      )}

      <div className="flex flex-col gap-3">
        {groups.map(({ rarity, rows }) => {
          const skin = raritySkin(rarity)
          return (
            <section key={rarity}>
              <h3
                className="mb-1.5 border-b border-white/[.07] pb-1 font-ar-display text-[0.6875rem] uppercase tracking-[0.12em]"
                style={{ color: skin.fg }}
              >
                {t(skin.nameKey)}
              </h3>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {rows.map((row) => (
                  <li
                    key={row.key}
                    className="flex min-w-0 items-center gap-2.5 rounded-lg border px-2 py-1.5"
                    style={{ borderColor: skin.bd, background: skin.bg }}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-md">
                      <ItemImage type={row.type} itemId={row.data} size={28} />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-ar text-[0.8125rem] font-semibold text-ar-ink">
                      {getItemName(tRoot, row.id, row.type)}
                    </span>
                    <span className="shrink-0 font-ar-mono text-[0.75rem] font-bold tabular-nums text-ar-amber">
                      ×{row.units}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>

      <p className="mt-3 font-ar text-[0.8125rem] text-ar-ink-dim">{t("cajas.remaining", { count: remaining })}</p>
    </Panel>
  )
}
