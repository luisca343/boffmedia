"use client"

import { useTranslations } from "next-intl"
import { Stages } from "@/components/smartrotom/vial"
import { arrival, clock, phaseOf, TOW_STAGES, towStage, type ServiceJob } from "@/app/smartrotom/garaje/_utils/service"

/** What the truck is doing, when it arrives and the stage of the tow. */
export function TowProgress({ job }: { job: ServiceJob }) {
  const t = useTranslations("garaje.tow")
  const stage = towStage(job)
  const eta = arrival(job)
  return (
    <section className="mb-job">
      <div>
        <h3 aria-live="polite">{t(`phase.${phaseOf(job) ?? "unknown"}`)}</h3>
        {eta !== null ? (
          <p>
            <span className="sr-only">{t("arrives", { time: clock(eta) })}</span>
            <span aria-hidden>{clock(eta)}</span>
          </p>
        ) : null}
      </div>
      {stage !== null ? <Stages label={t("stages.label")} current={stage} stages={TOW_STAGES.map((id) => ({ id, title: t(`stages.${id}`) }))} /> : null}
    </section>
  )
}
