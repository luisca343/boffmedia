"use client"

import { useTranslations } from "next-intl"
import { Button, Empty } from "@boffmedia/ui"
import { TorneoView } from "../../../torneos/_components/TorneoView"
import type { TournamentDetailApi, TnMatchApi } from "@/services/api/boffmedia/tournamentsService"
import { livePhase } from "./lifecycle"
import { Group } from "./parts"
import { ReportPanel } from "./ReportPanel"

/** Results in, disputes out, and the bracket as players see it. */
export function MatchesTab({
  tn,
  matches,
  onChanged,
  openGenerate,
}: {
  tn: TournamentDetailApi
  matches: TnMatchApi[]
  onChanged: () => void
  /** Absent while the header's own button already generates. */
  openGenerate?: () => void
}) {
  const t = useTranslations("tournaments")

  if (matches.length === 0) {
    return (
      <Empty size="panel" icon="sword" title={t("matchesEmptyTitle")} description={t("matchesEmpty")}>
        {openGenerate && <Button icon="bolt" onClick={openGenerate}>{t("generate")}</Button>}
      </Empty>
    )
  }

  const lp = livePhase(tn)
  return (
    <div className="grid gap-9 pt-2">
      {tn.status === "live" && <ReportPanel
        tid={tn.id}
        slug={tn.slug}
        bestOf={lp?.bestOf ?? tn.bestOf}
        matches={matches}
        onReported={onChanged}
      />}
      <Group title={t("bracketTitle")}>
        <div className="pt-4">
          <TorneoView detail={tn} />
        </div>
      </Group>
    </div>
  )
}
