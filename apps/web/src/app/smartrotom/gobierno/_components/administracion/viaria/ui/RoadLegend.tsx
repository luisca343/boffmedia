"use client"

import { useTranslations } from "next-intl"

/**
 * The plane's legend: each item is a stroke sample plus its name. Strokes take their colour from the
 * kit tokens, and every item is spelled out, so the map never relies on colour alone.
 */
export function RoadLegend({ className }: { className?: string }) {
  const t = useTranslations("boletin.viaria.legend")
  const items: { key: string; stroke?: string; dash?: string; width?: number; node?: boolean }[] = [
    { key: "node", node: true },
    { key: "open", stroke: "var(--m)", width: 3 },
    { key: "route", stroke: "var(--live)", width: 4 },
    { key: "alternative", stroke: "var(--ok)", width: 3, dash: "6 4" },
    { key: "closed", stroke: "var(--bad)", width: 3, dash: "8 4" },
    { key: "cut", stroke: "var(--gold)", width: 3, dash: "2 4" },
    { key: "selected", stroke: "var(--pend)", width: 6 },
  ]
  return (
    <ul aria-label={t("ariaLabel")} className={className ?? "flex flex-wrap gap-x-4 gap-y-2"} style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-2 text-[12px] text-[var(--m)]">
          <svg width="34" height="12" aria-hidden="true" focusable="false">
            {item.node ? (
              <circle cx="17" cy="6" r="4.5" style={{ fill: "var(--p)", stroke: "var(--i)", strokeWidth: 1.5 }} />
            ) : (
              <line x1="2" y1="6" x2="32" y2="6" style={{ stroke: item.stroke, strokeWidth: item.width, strokeDasharray: item.dash }} strokeLinecap="round" />
            )}
          </svg>
          {t(item.key)}
        </li>
      ))}
    </ul>
  )
}
