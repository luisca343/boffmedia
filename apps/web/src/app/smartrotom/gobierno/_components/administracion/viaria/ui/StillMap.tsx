"use client"

import type { MapPin } from "@/components/smartrotom/vial"
import type { Network, Point } from "@/app/smartrotom/gobierno/_types/viaria"
import { ViariaMap } from "./ViariaMap"

const ROOM = { left: 46, right: 46, top: 46, bottom: 46 }

/** The small map beside a file: it shows where the thing is and does nothing else. */
export function StillMap({ net, focus, segmentId, pin, maxScale }: { net: Network; focus: readonly Point[]; segmentId?: string; pin?: MapPin; maxScale?: number }) {
  return (
    <div className="vi-mini">
      <ViariaMap net={net} focus={focus} insets={ROOM} segmentId={segmentId} pins={pin ? [pin] : []} maxScale={maxScale} still />
    </div>
  )
}
