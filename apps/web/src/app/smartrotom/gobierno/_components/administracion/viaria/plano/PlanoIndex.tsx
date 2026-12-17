"use client"

import { useTranslations } from "next-intl"
import { RoadStatus } from "../ui/RoadStatus"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"

export interface PlanoIndexProps {
  net: Network
  selectedSegmentId: string | null
  selectedNodeId: string | null
  onSelectSegment: (id: string) => void
  onSelectNode: (id: string) => void
}

/**
 * The list alternative to the plan: every destination and every segment as a button. The same selection
 * as the map, for keyboard users, narrow windows and screen readers.
 */
export function PlanoIndex({ net, selectedSegmentId, selectedNodeId, onSelectSegment, onSelectNode }: PlanoIndexProps) {
  const t = useTranslations("boletin.viaria.plano")
  const nodeName = (id: string) => net.nodes.find((n) => n.id === id)?.name ?? id
  const row = { display: "block", width: "100%", textAlign: "left", padding: "10px 20px" } as const
  return (
    <div className="flex flex-col" style={{ maxHeight: "100%", overflow: "auto" }}>
      <h3 className="kick" style={{ padding: "14px 20px 6px" }}>
        {t("nodes")} · {net.nodes.length}
      </h3>
      {net.nodes.map((n) => (
        <button key={n.id} type="button" className="line" style={{ ...row, background: n.id === selectedNodeId ? "var(--h2)" : undefined }} aria-pressed={n.id === selectedNodeId} onClick={() => onSelectNode(n.id)}>
          <span>{n.advertised ? n.name : t("hiddenNode")}</span>
          <span className="mut mono" style={{ marginLeft: 10, fontSize: 12 }}>
            {n.code}
          </span>
        </button>
      ))}
      <h3 className="kick" style={{ padding: "14px 20px 6px" }}>
        {t("segments")} · {net.segments.length}
      </h3>
      {net.segments.map((s) => (
        <button
          key={s.id}
          type="button"
          className="line"
          style={{ ...row, background: s.id === selectedSegmentId ? "var(--h2)" : undefined }}
          aria-pressed={s.id === selectedSegmentId}
          onClick={() => onSelectSegment(s.id)}
        >
          <span className="block">
            {nodeName(s.from)} – {nodeName(s.to)}
          </span>
          <span className="mut" style={{ fontSize: 12, display: "flex", gap: 10, alignItems: "center", marginTop: 4 }}>
            <span className="mono">{s.length} bq</span>
            <RoadStatus status={segmentStatus(net, s.id)} />
          </span>
        </button>
      ))}
    </div>
  )
}
