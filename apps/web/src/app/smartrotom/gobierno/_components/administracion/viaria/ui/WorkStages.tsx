"use client"

import { useTranslations } from "next-intl"
import { Icon, type IconName } from "@/app/smartrotom/gobierno/_components/boletin/Icon"
import type { WorkState } from "@/app/smartrotom/gobierno/_types/viaria"

const STAGES: { state: Exclude<WorkState, "cancelled">; icon: IconName }[] = [
  { state: "scheduled", icon: "clock" },
  { state: "active", icon: "play" },
  { state: "paused", icon: "pause" },
  { state: "finished", icon: "check" },
]

/**
 * The confirmed stages of a work. The stages are the state of the file, not a percentage: nothing here
 * estimates progress. A cancelled work is shown as its own closing line.
 */
export function WorkStages({ state, closes, className }: { state: WorkState; closes: boolean; className?: string }) {
  const t = useTranslations("boletin.viaria.works")
  const current = state === "cancelled" ? null : state
  return (
    <div className={className}>
      <ol aria-label={t("stages")} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
        {STAGES.map((s) => {
          const isCurrent = s.state === current
          return (
            <li
              key={s.state}
              aria-current={isCurrent ? "step" : undefined}
              className="flex items-center gap-2"
              style={{ padding: "6px 10px", border: "1.5px solid var(--h)", opacity: isCurrent ? 1 : 0.62, fontWeight: isCurrent ? 700 : 400 }}
            >
              <Icon name={s.icon} />
              {t(s.state)}
            </li>
          )
        })}
      </ol>
      {state === "cancelled" && (
        <p className="mut flex items-center gap-2" style={{ margin: "8px 0 0" }}>
          <Icon name="close" />
          {t("cancelled")}
        </p>
      )}
      {closes && <p className="mut" style={{ margin: "8px 0 0", fontSize: 12 }}>{t("closesNote")}</p>}
    </div>
  )
}
