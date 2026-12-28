import { useCallback } from "react"
import { useLocale } from "next-intl"
import { roadDistance } from "./distance"

/** Writes blocks as the road signs do: «90 m», «1,5 km». Each app passes its own unit messages. */
export function useRoadDistance(unit: (key: "m" | "km", values: { value: string }) => string): (blocks: number, whole?: boolean) => string {
  const locale = useLocale()
  return useCallback(
    (blocks, whole) => {
      const { value, unit: key } = roadDistance(blocks, locale, whole)
      return unit(key, { value })
    },
    [unit, locale],
  )
}
