import { useFormatter, useTranslations } from "next-intl"
import type { Impact } from "@/app/smartrotom/gobierno/_utils/viaria/impact"
import type { Names } from "../ui"

/** One sentence for what a closure costs: who is left without a road, or how much further everybody goes. */
export function useImpactText(names: Names) {
  const t = useTranslations("boletin.viaria.plano.impact")
  const format = useFormatter()
  return ({ shut, isolated }: Impact, length: number): string => {
    if (isolated.length > 0) return t("isolated", { count: isolated.length, places: format.list(isolated) })
    if (shut === null) return t("apart")
    return shut > length ? t("detour", { distance: names.metres(shut - length) }) : t("nothing")
  }
}
