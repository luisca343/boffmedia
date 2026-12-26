import { useMemo } from "react"
import { useTranslations } from "next-intl"
import type { MapLabels } from "@/components/smartrotom/vial"

export function useMapLabels(): MapLabels {
  const t = useTranslations("garaje.map")
  return useMemo(() => ({ map: t("label"), player: t("player"), zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), centre: t("centre") }), [t])
}
