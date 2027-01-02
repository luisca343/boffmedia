import { useTranslations } from "next-intl"
import { moduleOf, type JobKind } from "@/app/smartrotom/trabajos/_utils/job"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"
import { useDealerFormat } from "@/app/smartrotom/garaje/_hooks/useDealerFormat"
import { useRoadDistance } from "@/components/smartrotom/vial"
import { intlLocale } from "@boffmedia/ui/locale"
import { useLocale } from "next-intl"

/** How Empleo writes places, cargo, money, distances and hours. */
export function useWords() {
  const t = useTranslations("boletin.sede.empleo")
  const locale = intlLocale(useLocale())
  const distance = useRoadDistance(useTranslations("boletin.sede.empleo.units"))
  const { money, date } = useDealerFormat()
  const cargo = (id: string) => {
    const known = moduleOf(id)
    return known ? t(`modules.${known.id}`) : id
  }
  return {
    t,
    money,
    date,
    distance,
    cargo,
    site: siteName,
    hour: (seconds: number) => new Date(seconds * 1000).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
    jobTitle: (job: { kind: JobKind; to: string }) => t(`job.${job.kind}`, { to: siteName(job.to) }),
  }
}

export type Words = ReturnType<typeof useWords>
