"use client"

import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent, ReactNode } from "react"
import { useTranslations } from "next-intl"
import { usePathname, useRouter } from "next/navigation"
import { ASSET, staticAsset } from "@/lib/assets"
import { takeRefusal } from "../_utils/startIntent"
import type { MinaRefusal } from "../_utils/startIntent"
import { MenuNav, MINA_HOME, activePanel } from "./MenuNav"

const PAINTING = staticAsset(ASSET.smartrotom.img, "fondoMina.avif")

/**
 * The menu screen: the painting, the menu, the energy bar, and the open panel (the route's page)
 * in `children`. Rendered by `(menu)/layout.tsx`, so it persists across panel switches.
 */
export function MinaHome({ children }: { children: ReactNode }) {
  const t = useTranslations("mina")
  const router = useRouter()
  const pathname = usePathname()
  const rootRef = useRef<HTMLDivElement>(null)
  const [refusal, setRefusal] = useState<MinaRefusal | null>(null)
  const taken = useRef(false)

  const panelOpen = activePanel(pathname) !== null

  // The dig screen leaves one refusal behind (no energy / failed). Read it once; a ref keeps the
  // strict-mode double effect from reading the emptied store a second time.
  useEffect(() => {
    if (taken.current) return
    taken.current = true
    setRefusal(takeRefusal())
  }, [])

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true })
  }, [])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Escape" || e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target as HTMLElement
    if (target.closest("input, textarea, select, [contenteditable='true']")) return
    if (!panelOpen) return
    router.push(MINA_HOME)
  }

  return (
    <div ref={rootRef} className="mn-home" tabIndex={-1} onKeyDown={onKeyDown} style={{ outline: "none" }}>
      <img className="mn-art" src={PAINTING} alt="" draggable={false} />
      <div className={panelOpen ? "mn-shade on" : "mn-shade"} />
      <MenuNav />
      {children}
      {refusal ? (
        <div
          className="mn-note warn"
          role="status"
          style={{ position: "absolute", left: "clamp(8px, 1.6cqw, 26px)", bottom: "clamp(8px, 2.4cqh, 26px)", zIndex: 4, maxWidth: "min(420px, 60cqw)" }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3 2 21h20zM12 10v5M12 18v.5" />
          </svg>
          <span className="mn-note-t">{t(`play.refused.${refusal}`)}</span>
        </div>
      ) : null}
    </div>
  )
}
