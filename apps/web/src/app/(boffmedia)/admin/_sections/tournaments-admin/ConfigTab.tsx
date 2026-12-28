"use client"

import type { TnPhaseApi, TournamentDetailApi } from "@/services/api/boffmedia/tournamentsService"
import { EditPanel } from "./EditPanel"
import { PhasesManager } from "./PhasesEditor"

/** What describes the tournament rather than operates it: its settings and its phase plan. */
export function ConfigTab({
  tn,
  editingPhaseId,
  onEditPhase,
  onChange,
}: {
  tn: TournamentDetailApi
  editingPhaseId: number | null
  onEditPhase: (phase: TnPhaseApi) => void
  onChange: () => void
}) {
  return (
    <div className="grid gap-9 pt-2 [&>section]:max-w-[60rem]">
      <PhasesManager detail={tn} editingId={editingPhaseId} onEdit={onEditPhase} onChange={onChange} />
      <EditPanel detail={tn} primary={editingPhaseId === null} onChange={onChange} />
    </div>
  )
}
