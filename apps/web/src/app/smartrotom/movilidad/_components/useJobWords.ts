import { useTranslations } from "next-intl"
import type { Job, JobMove } from "@/app/smartrotom/trabajos/_utils/job"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"

/** How Movilidad names a job, what comes next in it and what can be done. */
export function useJobWords() {
  const t = useTranslations("movil.job")
  const load = (job: Job) => (job.kind === "parcel" ? ("parcel" as const) : ("cargo" as const))
  return {
    t,
    title: (job: Job) => t(`title.${job.kind}`, { to: siteName(job.to) }),
    next: (job: Job) => {
      const what = job.stage === 0 ? (job.waiting ? "waiting" : "load") : job.stage === 1 ? (job.returning ? "back" : "drop") : "end"
      return t(`next.${load(job)}.${what}`, { site: siteName(job.next.site) })
    },
    move: (job: Job, { move, lot }: JobMove) => {
      if (move === "cancel" || move === "quit" || move === "accept") return t("leave")
      if (lot !== undefined && (move === "deliver" || move === "return")) return t(`lot.${move}`, { lot })
      return move === "unload" && job.returning ? t("move.handBack") : t(`move.${move}`, { load: load(job) })
    },
  }
}
