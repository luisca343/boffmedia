import { useCallback } from "react"
import { useTranslations } from "next-intl"
import type { Asset, Network } from "@/app/smartrotom/gobierno/_types/viaria"
import type { Names } from "./names"

/** What a thing by the road is called and where it stands on its segment. A sign goes by its own name. */
export function useAssetText(net: Network, names: Names) {
  const t = useTranslations("boletin.viaria.inspection")
  const tk = useTranslations("boletin.viaria.inventario.kind")
  return useCallback(
    (asset: Asset) => {
      const segment = net.segments.find((s) => s.id === asset.segmentId)
      return {
        name: net.signs.find((s) => s.id === asset.signId)?.name ?? tk(asset.kind),
        where: segment ? t("at", { distance: names.metres((segment.length * asset.at) / 100), place: names.node(segment.from) }) : "",
      }
    },
    [net, names, t, tk],
  )
}
