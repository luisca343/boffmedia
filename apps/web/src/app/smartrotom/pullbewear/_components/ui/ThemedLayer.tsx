"use client"

import type { ReactNode } from "react"
import { ThemedLayer as BehaviorThemedLayer } from "@/components/smartrotom/behavior/ThemedLayer"

/** Pull&Bewear's scope-root classes: the tokens resolve off `.pb-app`. */
export const PB_SCOPE = "pb-app font-pb text-pb-ink"

/**
 * Re-applies the scope root to anything portaled to `document.body`, where every `--pb-*` token
 * would resolve to nothing. Reach for it whenever a component portals.
 */
export function ThemedLayer({ children }: { children: ReactNode }) {
  return <BehaviorThemedLayer scope={PB_SCOPE}>{children}</BehaviorThemedLayer>
}
