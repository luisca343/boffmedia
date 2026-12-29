import type {
  TnFormat,
  TnKind,
  TnPhaseFormat,
  TnAdvanceType,
  TnParticipantStatus,
} from "@/services/api/boffmedia/tournamentsService"

export const FORMATS: TnFormat[] = ["single", "double", "groups", "roundrobin", "swiss", "leaderboard"]
export const KINDS: TnKind[] = ["solo", "team", "entry"]
export const PHASE_FORMATS: TnPhaseFormat[] = ["swiss", "single", "double", "roundrobin", "groups", "leaderboard"]
export const ADVANCE_TYPE_OPTIONS: { value: TnAdvanceType; labelKey: string }[] = [
  { value: "record", labelKey: "constants.advanceRecord" },
  { value: "top_n", labelKey: "constants.advanceTopN" },
  { value: "top_or_record", labelKey: "constants.advanceTopOrRecord" },
  { value: "min_points", labelKey: "constants.minPoints" },
  { value: "asymmetric", labelKey: "constants.asymmetric" },
  { value: "all", labelKey: "constants.advanceAll" },
]
export const PARTICIPANT_STATUS: { value: TnParticipantStatus; labelKey: string }[] = [
  { value: "active", labelKey: "constants.participantActive" },
  { value: "eliminated", labelKey: "constants.participantEliminated" },
  { value: "withdrew", labelKey: "constants.participantWithdrew" },
  { value: "disqualified", labelKey: "constants.participantDisqualified" },
  // Set by entry resolution, not chosen by an admin — but selectable so a
  // wrongly-dropped entrant can be put back by hand as well as via `readmit`.
  { value: "dropped", labelKey: "constants.participantDropped" },
]
