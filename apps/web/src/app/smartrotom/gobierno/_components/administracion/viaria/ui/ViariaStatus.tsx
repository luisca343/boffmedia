"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"

/**
 * The status line under every Red viaria view: the network's counts, its version, and whatever real action the
 * view adds on the right. Nothing here is a control; a view that has no real export passes none.
 */
export function ViariaStatus({ net, actions }: { net: Network; actions?: ReactNode }) {
  const t = useTranslations("boletin.viaria.plano")
  const closed = net.segments.filter((s) => segmentStatus(net, s.id) === "closed").length
  const cut = net.segments.filter((s) => segmentStatus(net, s.id) === "cut" || net.causes.some((c) => c.segmentId === s.id && c.kind === "cut")).length
  return (
    <>
      <span className="mono" style={{ fontSize: 13, color: "var(--m)" }}>
        <strong style={{ color: "var(--i)" }}>{t("summary", { nodes: net.nodes.length, segments: net.segments.length, closed, cut })}</strong>
      </span>
      <span className="flex items-center gap-4">
        <span className="mono" style={{ fontSize: 13, color: "var(--m)" }}>
          {t("version", { version: net.version })}
        </span>
        {actions}
      </span>
    </>
  )
}
