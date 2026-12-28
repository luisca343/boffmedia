import { useMemo } from "react"
import { useLocale, useTranslations } from "next-intl"
import { roadDistance } from "@/components/smartrotom/vial"
import type { Network, Segment } from "@/app/smartrotom/gobierno/_types/viaria"
import { nodeName, roadCode, type NodeName } from "@/app/smartrotom/gobierno/_utils/viaria/names"

/** A code that a line never breaks at its hyphen. */
const whole = (code: string) => code.replace("-", "\u2060-\u2060")

/** The words for places, segments and distances, the same in the five sections. */
export function useNames(net: Network) {
  const t = useTranslations("boletin.viaria.names")
  const locale = useLocale()
  return useMemo(() => {
    /** `own` is a road already named beside the text: repeating it would say nothing. */
    const text = (n: NodeName, own = ""): string => {
      if (n.kind === "place") return n.name
      const others = n.codes.filter((c) => c !== own)
      const codes = (others.length > 0 ? others : n.codes).slice(0, 3).map(whole).join(" · ")
      if (n.kind === "roundabout") return codes ? t("roundabout", { codes }) : t("roundaboutAlone")
      return codes ? t("crossing", { codes }) : t("crossingAlone")
    }
    const node = (id: string, own?: string) => {
      const found = net.nodes.find((n) => n.id === id)
      return found ? text(nodeName(net, found), own) : t("crossingAlone")
    }
    const segment = (id: string) => {
      const s = net.segments.find((x) => x.id === id)
      const own = s ? roadCode(net, s.roadId) : ""
      return s ? t("segment", { from: node(s.from, own), to: node(s.to, own) }) : t("missing")
    }
    return {
      node,
      segment,
      /** Where a road begins or ends: a town, or the road it leaves. */
      end: (id: string, own: string) => {
        const found = net.nodes.find((n) => n.id === id)
        const name = found ? nodeName(net, found) : null
        const other = name && name.kind !== "place" ? name.codes.find((c) => c !== own) : undefined
        return other ? t("road", { code: whole(other) }) : node(id, own)
      },
      code: (s: Pick<Segment, "roadId"> | undefined) => (s ? roadCode(net, s.roadId) : ""),
      codeOf: (segmentId: string) => roadCode(net, net.segments.find((s) => s.id === segmentId)?.roadId ?? ""),
      metres: (blocks: number, round?: boolean) => {
        const { value, unit } = roadDistance(blocks, locale, round)
        return t(unit, { value })
      },
      /** Whole kilometres, for a total. */
      kilometres: (blocks: number) => t("km", { value: new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(blocks / 1000) }),
      time: (seconds: number) => (seconds < 60 ? t("s", { value: Math.max(1, Math.round(seconds)) }) : t("min", { value: Math.round(seconds / 60) })),
    }
  }, [net, t, locale])
}

export type Names = ReturnType<typeof useNames>
