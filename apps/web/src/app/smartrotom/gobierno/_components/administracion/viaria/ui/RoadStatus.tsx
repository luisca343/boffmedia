"use client"

import { useTranslations } from "next-intl"
import type { SegmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"

const DOT: Record<SegmentStatus, string> = { open: "var(--ok)", closed: "var(--bad)", cut: "var(--bad)", paused: "var(--pend)", pending: "var(--live)" }

/**
 * The state of a segment as plain text with a dot, as the 84 writes it («Abierto»). The word carries the meaning;
 * the dot only repeats it, so the status never depends on colour alone.
 */
export function RoadStatus({ status, className }: { status: SegmentStatus; className?: string }) {
  const t = useTranslations("boletin.viaria.status")
  return (
    <span className={className} style={{ display: "inline-flex", alignItems: "center", gap: 7, whiteSpace: "nowrap", fontSize: 13 }}>
      <i aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: DOT[status], display: "inline-block" }} />
      {t(status)}
    </span>
  )
}
