import * as React from "react"
import { Badge, CHIP_FOCUS, Icon, chipClasses, cn, type IconName } from "@boffmedia/ui"
import { statusBadge, type StatusKey } from "@/components/boffmedia/ui/events/status-map"

// Pieces shared by the two match-report surfaces: TmReportPanel (TmMatchView, namespace
// common.tournaments) and LiveReportPanel (torneos/[slug]/partida, namespace torneos.report).
// No hooks and no translations here: the caller passes the translated label.

export type ReportPhase = "verified" | "awaiting" | "dispute" | "incoming" | "edit"

/** Report phase -> status key + icon. The keys equal `REPORT_PHASE_STATUS` in events/status-map. */
export const REPORT_PHASE_BADGE: Record<ReportPhase, { key: StatusKey; icon: IconName }> = {
  verified: { key: "open", icon: "check" },
  awaiting: { key: "playing", icon: "clock" },
  dispute: { key: "cancelled", icon: "alert" },
  incoming: { key: "playing", icon: "clock" },
  edit: { key: "soon", icon: "edit" },
}

/** The phase pill: status badge plus a decorative icon. */
export function TmReportPhase({ phase, label }: { phase: ReportPhase; label: React.ReactNode }) {
  const { key, icon } = REPORT_PHASE_BADGE[phase]
  return (
    <Badge {...statusBadge(key)}>
      <Icon name={icon} size={12} aria-hidden />
      {label}
    </Badge>
  )
}

/** Win / loss picker button classes (use with `aria-pressed`). */
export function reportPickClasses(selected: boolean, side: "win" | "loss"): string {
  return cn(
    chipClasses(selected, "md"),
    CHIP_FOCUS,
    "flex-1 justify-center px-3 enabled:cursor-pointer",
    // Hover is for a pick that is not made yet: a selected one keeps its ok / bad colours.
    !selected && "enabled:hover:text-txt enabled:hover:border-line-2",
    selected && (side === "win" ? "border-ok bg-ok-tint text-ok-fg [--cut-line:var(--ok)]" : "border-bad bg-bad-tint text-bad-fg [--cut-line:var(--bad)]"),
  )
}
