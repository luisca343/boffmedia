// DESK (infrastructure). Everything portaled in this app — the replay sheet, the toasts
// — is desk chrome, and this is what makes it themeable at all.

"use client"

import { useEffect, useState, type ReactNode } from "react"
import { ThemedLayer as SharedThemedLayer } from "@/components/smartrotom/behavior/ThemedLayer"

/** Pasaporte's scope-root classes — reused by the ThemedLayer below and by Modal's skin. */
export const PS_SCOPE = "ps-app font-ps text-ps-chrome-fg"

/**
 * Re-applies `.ps-app` to portaled content.
 *
 * A portal lands on `document.body`, outside the app root — and every `ps-*` token is a
 * CSS var declared ON that root, so a modal rendered through `createPortal` comes out
 * with no paper, no ink and no foil. `display: contents` re-declares the vars without adding
 * a box to the layout.
 *
 * `data-motion` is a DOCUMENT property (whether anything animates at all) and must ride along
 * or a portaled sheet would ignore the reader's choice. Rather than couple this primitive to
 * a store, it mirrors whatever the live app root says — and keeps mirroring it, so flipping
 * «Reducir movimiento» while a menu is open updates the menu too.
 */
export function ThemedLayer({ children }: { children: ReactNode }) {
  const [motion, setMotion] = useState("on")

  useEffect(() => {
    // `:not([data-portal])` excludes the layers this component itself mounts into body.
    const root = document.querySelector<HTMLElement>(".ps-app:not([data-portal])")
    if (!root) return

    const sync = () => setMotion(root.dataset.motion ?? "on")
    sync()

    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["data-motion"] })
    return () => observer.disconnect()
  }, [])

  return (
    <SharedThemedLayer scope={PS_SCOPE}>
      {/* A second `.ps-app` that renders no box: the `[data-motion='off']` rule is scoped to
          `.ps-app[data-motion]`, so the attribute has to sit on an element with that class. */}
      <div className="ps-app" data-portal="" data-motion={motion} style={{ display: "contents" }}>
        {children}
      </div>
    </SharedThemedLayer>
  )
}
