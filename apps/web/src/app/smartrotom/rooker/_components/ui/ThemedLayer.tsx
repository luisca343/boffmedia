"use client"

import type { ReactNode } from "react"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { useDisplayStore } from "../../_stores/displayStore"

/** Rooker's scope-root classes — reused by the ThemedLayer below and by Modal's shell. */
export const RK_SCOPE = "rk-app font-rk text-rk-fg"

/**
 * Re-applies Rooker's scope root to portaled content.
 *
 * Anything rendered through `createPortal` lands on `document.body`, outside `.rk-app`
 * — so every `rk-*` token in it resolves to nothing and it paints unthemed. The scope
 * root is a class PLUS five static attributes (style, theme, ink, density, reactions)
 * on the same element, because the tokens are attribute selectors on `.rk-app`; this
 * layer copies all five from the same sources the real root reads. `display: contents`
 * re-applies the tokens without adding a box.
 *
 * Reach for it whenever you portal.
 */
export function ThemedLayer({ children }: { children: ReactNode }) {
  const mode = useRotomMode()
  const display = useDisplayStore()

  return (
    <div
      className={RK_SCOPE}
      data-style={display.style}
      data-theme={mode}
      data-ink={display.ink}
      data-density={display.density}
      data-rx={display.reactions}
      style={{ display: "contents" }}
    >
      {children}
    </div>
  )
}
