"use client"

import { useVgcT } from "../../i18n";
import { DkSub, DkSubNote } from "@boffmedia/ui/datakit"
import { fmtCount } from "../_lib/meta-types"
import { Seg } from "@boffmedia/ui"

interface VgcSubbarProps {
  view: string
  curTourName?: string
  curTourPlayers?: number
  curTourIsCombined?: boolean
  combinedCount?: number
  onViewChange: (view: string) => void
}

export function VgcSubbar({
  view,
  curTourName,
  curTourPlayers,
  curTourIsCombined,
  combinedCount,
  onViewChange,
}: VgcSubbarProps) {
  const t = useVgcT("meta")

  return (
    <DkSub>
      <Seg
        size="sm"
        value={view}
        aria-label={t("aria.tournamentView")}
        onChange={onViewChange}
        options={[
          { value: "aggregate", label: t("tabs.aggregate") },
          { value: "players", label: t("tabs.players") },
          { value: "divergence", label: t("tabs.divergence") },
        ]}
      />
      <DkSubNote>
        {curTourIsCombined
          ? t("sub.combined", { count: combinedCount ?? 0 })
          : curTourName
            ? curTourPlayers
              ? t("sub.tourWithPlayers", { name: curTourName, count: fmtCount(curTourPlayers) })
              : curTourName
            : ""}
      </DkSubNote>
    </DkSub>
  )
}
