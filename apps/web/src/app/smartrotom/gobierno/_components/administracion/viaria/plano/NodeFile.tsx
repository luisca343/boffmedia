"use client"

import { useTranslations } from "next-intl"
import { RoadStatus } from "../ui/RoadStatus"
import { Button } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"

export interface NodeFileProps {
  net: Network
  nodeId: string
  onSetAdvertised?: (advertised: boolean) => void
  onUseAs?: (role: "origin" | "destination") => void
  onSelectSegment: (segmentId: string) => void
}

/**
 * The file of a node: its name, code and road, whether it is announced as a destination, and the segments
 * that join it. Hiding a node keeps its traffic and geometry; only the announcement changes.
 */
export function NodeFile({ net, nodeId, onSetAdvertised, onUseAs, onSelectSegment }: NodeFileProps) {
  const t = useTranslations("boletin.viaria.plano")
  const node = net.nodes.find((n) => n.id === nodeId)
  if (!node) return <p className="mut">{t("missing")}</p>
  const road = net.roads.find((r) => r.id === node.roadId)
  const joins = net.segments.filter((s) => s.from === nodeId || s.to === nodeId)
  const other = (s: { from: string; to: string }) => net.nodes.find((n) => n.id === (s.from === nodeId ? s.to : s.from))
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="kick" style={{ margin: 0 }}>
          {t("nodeKicker", { code: node.code || "—" })}
        </p>
        <h2 className="h2" style={{ margin: "4px 0 0" }}>
          {node.advertised ? node.name : t("hiddenNode")}
        </h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>
          {road ? `${road.code} · ${road.name}` : "—"} · {node.roundabout ? t("roundabout") : t("junction")}
        </p>
      </div>
      {onSetAdvertised && (
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={node.advertised} onChange={(e) => onSetAdvertised(e.target.checked)} />
          {t("advertise")}
        </label>
      )}
      {!node.advertised && <p className="mut" style={{ margin: 0 }}>{t("hiddenNote")}</p>}
      {onUseAs && (
        <div className="hstack" style={{ gap: 8 }}>
          <Button size="sm" onClick={() => onUseAs("origin")}>
            {t("useOrigin")}
          </Button>
          <Button size="sm" disabled={!node.advertised} onClick={() => onUseAs("destination")}>
            {t("useDestination")}
          </Button>
        </div>
      )}
      <div>
        <h3 className="h3" style={{ fontSize: 22, margin: "0 0 8px" }}>
          {t("connections")}
        </h3>
        {joins.length === 0 && <p className="mut">{t("noConnections")}</p>}
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
          {joins.map((s) => (
            <li key={s.id}>
              <button type="button" className="line" style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 10, padding: "8px 0" }} onClick={() => onSelectSegment(s.id)}>
                <span>{other(s)?.advertised ? other(s)?.name : t("hiddenNode")}</span>
                <span className="mono" style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  {s.length} bq <RoadStatus status={segmentStatus(net, s.id)} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
