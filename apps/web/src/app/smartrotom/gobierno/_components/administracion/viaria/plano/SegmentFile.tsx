"use client"

import { useTranslations } from "next-intl"
import { RoadStatus } from "../ui/RoadStatus"
import { RestrictionList } from "../ui/RestrictionList"
import { Facts, SelectField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"

export interface SegmentFileProps {
  net: Network
  segmentId: string
  /** Changes the road of the segment. Omitted = read only. */
  onAssignRoad?: (roadId: string) => void
  onOpenSource?: (sourceId: string) => void
}

/**
 * The file of one segment: where it runs, its length, the road it belongs to, the limit requested for that
 * road, its state and every cause that closes or cuts it. The road is descriptive; the length is Roads' measure.
 */
export function SegmentFile({ net, segmentId, onAssignRoad, onOpenSource }: SegmentFileProps) {
  const t = useTranslations("boletin.viaria.plano")
  const td = useTranslations("boletin.viaria.direction")
  const seg = net.segments.find((s) => s.id === segmentId)
  if (!seg) return <p className="mut">{t("missing")}</p>
  const from = net.nodes.find((n) => n.id === seg.from)
  const to = net.nodes.find((n) => n.id === seg.to)
  const road = net.roads.find((r) => r.id === seg.roadId)
  const causes = net.causes.filter((c) => c.segmentId === segmentId)
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="kick" style={{ margin: 0 }}>
            {t("segmentKicker", { code: road?.code ?? "—" })}
          </p>
          <RoadStatus status={segmentStatus(net, segmentId)} />
        </div>
        <h2 className="h2" style={{ margin: "4px 0 0" }}>
          {from?.name ?? "—"} – {to?.name ?? "—"}
        </h2>
        <p className="mut" style={{ margin: "6px 0 0" }}>{td("both")}</p>
      </div>
      <Facts
        items={[
          { label: t("length"), value: `${seg.length} bq` },
          { label: t("roadFact"), value: road?.code ?? "—" },
          { label: t("limit"), value: road?.requestedSpeed != null ? `${road.requestedSpeed} km/h` : t("noLimit") },
        ]}
      />
      {onAssignRoad && road ? (
        <SelectField
          label={t("roadOfSegment")}
          value={road.id}
          onChange={onAssignRoad}
          options={net.roads.map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` }))}
          hint={t("roadHint")}
        />
      ) : (
        <p className="mut" style={{ margin: 0 }}>
          {t("roadOfSegment")}: {road ? `${road.code} · ${road.name}` : "—"}
        </p>
      )}
      <div>
        <h3 className="h3" style={{ fontSize: 22, margin: "0 0 8px" }}>
          {t("restrictions")}
        </h3>
        <RestrictionList causes={causes} onOpenSource={onOpenSource} />
      </div>
    </div>
  )
}
