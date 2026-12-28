import { useTranslations } from "next-intl"
import { useRoadDistance } from "@/components/smartrotom/vial"

/** Blocks as the road signs write them: «90 m», «1,5 km». */
export function useDistance(): (blocks: number, whole?: boolean) => string {
  return useRoadDistance(useTranslations("garaje.units"))
}
