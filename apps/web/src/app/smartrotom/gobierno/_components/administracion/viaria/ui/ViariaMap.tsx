"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { RoadMap, toPlan, type MapMark, type MapPin, type PlanPoint, type Size } from "@/components/smartrotom/vial"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { blockingCauses } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { toRoadView } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import { useNames } from "./names"

type Focus = readonly PlanPoint[] | ((size: Size) => readonly PlanPoint[])

/**
 * The road map in the ink of the Boletín, over the network of this desk: it speaks in segments and nodes, and draws
 * what is shut and why. The small one beside a file is still: nothing on it can be dragged or chosen.
 */
export function ViariaMap({
  net,
  focus,
  insets,
  maxScale,
  segmentId,
  nodeId,
  road,
  route,
  alternative,
  pins,
  onSegment,
  onNode,
  onPin,
  still = false,
}: {
  net: Network
  focus?: Focus
  insets?: React.ComponentProps<typeof RoadMap>["insets"]
  maxScale?: number
  segmentId?: string | null
  nodeId?: string | null
  /** The code of a road to set apart. */
  road?: string | null
  route?: readonly PlanPoint[]
  alternative?: readonly PlanPoint[]
  pins?: readonly MapPin[]
  onSegment?: (id: string) => void
  onNode?: (id: string) => void
  onPin?: (id: string) => void
  still?: boolean
}) {
  const t = useTranslations("boletin.viaria.map")
  const names = useNames(net)
  const graph = React.useMemo(() => {
    const { view, segmentIds, nodeIds } = toRoadView(net)
    const marks = segmentIds.flatMap((id, road): MapMark[] => {
      const status = segmentStatus(net, id)
      if (status === "cut") return [{ road, tone: "cut" }]
      if (status === "paused") return [{ road, tone: "work" }]
      if (status !== "closed") return []
      return [{ road, tone: blockingCauses(net, id).every((c) => c.kind === "work") ? "work" : "closed" }]
    })
    return { plan: toPlan(view), segmentIds, nodeIds, marks }
  }, [net])
  const labels = React.useMemo(() => ({ map: t("label"), player: t("player"), zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), centre: t("centre") }), [t])
  return (
    <RoadMap
      plan={graph.plan}
      skin="boletin"
      focus={focus ?? graph.plan.nodes}
      insets={insets}
      maxScale={maxScale ?? 0.3}
      marks={graph.marks}
      selectedRoad={segmentId ? graph.segmentIds.indexOf(segmentId) : null}
      selectedNode={nodeId ? graph.nodeIds.indexOf(nodeId) : null}
      highlight={road}
      route={route}
      alternative={alternative}
      pins={pins}
      onRoad={onSegment && ((index) => onSegment(graph.segmentIds[index]))}
      onNode={onNode && ((index) => onNode(graph.nodeIds[index]))}
      onPin={onPin}
      labels={labels}
      controls={!still}
      formatDistance={names.metres}
    />
  )
}
