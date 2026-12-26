"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import type { Asset } from "@/app/smartrotom/gobierno/_types/viaria"
import type { ViariaDesk } from "@/app/smartrotom/gobierno/_hooks/useViariaDesk"
import { needsCare } from "@/app/smartrotom/gobierno/_utils/viaria/board"
import { placeOn } from "@/app/smartrotom/gobierno/_utils/viaria/impact"
import { StillMap } from "../ui"

/** Half the side of the ground shown around a sign, in blocks. */
const REACH = 420

/** The thing as it stands by the road, and beside it where it stands. */
export function Elevation({ desk, asset, stand, children, unplaced }: { desk: ViariaDesk; asset: Asset | null; stand: "gantry" | "post"; children: React.ReactNode; /** Shown instead of the map for a sign nobody has placed yet. */ unplaced?: React.ReactNode }) {
  const t = useTranslations("boletin.viaria.senales")
  const segment = asset ? desk.net.segments.find((s) => s.id === asset.segmentId) : undefined
  const at = segment && asset ? placeOn(segment, asset.at) : null
  return (
    <div className="vi-elevation">
      <div className="vi-air" data-stand={stand}>
        {children}
        <i aria-hidden />
        <i aria-hidden />
      </div>
      {asset && at ? (
        <StillMap
          net={desk.net}
          focus={[{ x: at.x - REACH, z: at.z - REACH * 0.6 }, { x: at.x + REACH, z: at.z + REACH * 0.6 }]}
          maxScale={0.4}
          pin={{ id: asset.id, at, text: t("pin"), tone: needsCare(asset) ? "bad" : "good", active: true, label: t("where") }}
        />
      ) : (
        <div className="vi-mini vi-unplaced">{unplaced}</div>
      )}
    </div>
  )
}
