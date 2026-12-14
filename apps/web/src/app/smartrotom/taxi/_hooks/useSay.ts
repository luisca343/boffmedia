"use client"

import { useCallback } from "react"
import { useTranslations } from "next-intl"
import type { Msg, Text } from "../_utils/ticket"

/**
 * Turns the ticket model's data into words. A `Text` is either verbatim (a stop name) or a
 * `Msg` — a key under the `taxi` namespace plus ICU values, any of which may itself be a
 * `Msg` (a compass point inside a sentence). The model never holds copy; this is the one
 * place that does.
 */
export function useSay() {
  const t = useTranslations("taxi")
  return useCallback(
    function say(x: Text | null | undefined): string {
      if (x == null) return ""
      if (typeof x === "string") return x
      const values: Record<string, string | number> = {}
      for (const [k, v] of Object.entries(x.values ?? {})) values[k] = typeof v === "object" ? say(v as Msg) : v
      return t(x.key, values)
    },
    [t],
  )
}
