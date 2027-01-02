import { useTranslations } from "next-intl"
import { arrival, clock, phaseOf } from "@/app/smartrotom/garaje/_utils/service"
import { useDistance } from "@/app/smartrotom/garaje/_hooks/useDistance"
import type { Job } from "@/app/smartrotom/trabajos/_utils/job"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"
import { modelName } from "@/components/smartrotom/vial"
import type { Journey } from "../_hooks/useJourney"
import type { Rental } from "../_hooks/useRental"
import type { Tow } from "../_hooks/useTow"
import { liveContract, minutesLeft } from "../_utils/rental"
import type { CurrentItem } from "./CurrentBar"
import { useJobWords } from "./useJobWords"

/** What is under way, the most pressing first: the job, the tow and the vehicle on hire. */
export function useCurrentItems({ job, journey, tow, rental, onJob, onRoute, onTow, onRental }: { job: Job | null; journey: Journey; tow: Tow | null; rental: Rental; onJob: () => void; onRoute: () => void; onTow: () => void; onRental: () => void }): CurrentItem[] {
  const t = useTranslations("movil.current")
  const tg = useTranslations("garaje.tow")
  const words = useJobWords()
  const distance = useDistance()
  const items: CurrentItem[] = []
  if (job) {
    const go = journey.place && !journey.arrived
    items.push({
      id: "job",
      icon: "parcel",
      title: words.title(job),
      note: words.next(job),
      figure: journey.metres !== null ? { value: distance(journey.metres), label: t("until", { site: siteName(job.next.site) }) } : null,
      action: go ? { label: t("takeMe"), onClick: onRoute } : { label: t("seeJob"), onClick: onJob },
      onOpen: onJob,
    })
  }
  if (tow) {
    const eta = arrival(tow.job)
    items.push({
      id: "tow",
      icon: "tow",
      title: tow.vehicle ? t("tow", { name: modelName(tow.vehicle.model).name }) : tg("activeTitle"),
      note: tg(`phase.${phaseOf(tow.job) ?? "unknown"}`),
      figure: eta !== null ? { value: clock(eta), label: t("toArrive") } : null,
      action: { label: t("seeTow"), onClick: onTow },
      onOpen: onTow,
    })
  }
  const contract = liveContract(rental.frame)
  if (contract) {
    const now = rental.frame?.now ?? 0
    const left = contract.state === "ACTIVE" ? minutesLeft(contract.until, now) : 0
    const { make, name } = modelName(contract.price.model)
    items.push({
      id: "rental",
      icon: "key",
      title: t("rental", { name: `${make} ${name}`.trim() }),
      note: left > 0 ? t("rentalBack") : t("rentalOver"),
      figure: left > 0 ? { value: t("minutes", { count: left }), label: t("ofRent") } : null,
      action: { label: t("seeRental"), onClick: onRental },
      onOpen: onRental,
    })
  }
  return items
}
