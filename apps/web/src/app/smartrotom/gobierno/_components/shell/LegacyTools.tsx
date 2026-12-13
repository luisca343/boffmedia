"use client"

import { useEffect, useId, useRef, type KeyboardEvent } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useGobMe } from "../../_hooks/useGobMe"
import { hrefOf, LEGACY_TOOLS } from "../../_utils/boletinNav"
import { IconButton } from "../boletin"

const FOCUSABLE = 'a[href], button:not([disabled])'

/**
 * «Herramientas anteriores»: the old pages Despacho still needs while their replacement is not
 * built. A list of plain links in a dialog, so it works the same from the full sidebar, the icon
 * rail and the phone bar. Each row disappears from boletinNav the slice its screen ships.
 */
export function LegacyTools({ onClose }: { onClose: () => void }) {
  const t = useTranslations("boletin.nav")
  const tl = useTranslations("boletin.legacy")
  const td = useTranslations("boletin.dialogs")
  const { isAdmin } = useGobMe()
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const tools = LEGACY_TOOLS.filter((tool) => !tool.adminOnly || isAdmin)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        closeRef.current()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      opener?.focus?.()
    }
  }, [])

  const trap = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !panel.current) return
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) return
    const active = document.activeElement
    if (e.shiftKey && active === items[0]) {
      e.preventDefault()
      items[items.length - 1].focus()
    } else if (!e.shiftKey && active === items[items.length - 1]) {
      e.preventDefault()
      items[0].focus()
    }
  }

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} className="dlg" onKeyDown={trap}>
        <div className="dh">
          <div className="gb-grow">
            <div className="kick">{t("legacyKicker")}</div>
            <h2 id={titleId} className="h3" style={{ fontSize: 24, marginTop: 4 }}>
              {t("legacy")}
            </h2>
          </div>
          <IconButton icon="close" label={td("close")} onClick={onClose} />
        </div>
        <div className="db scroll">
          <p>{t("legacyIntro")}</p>
          <div>
            {tools.map((tool) => (
              <Link key={tool.slug} href={hrefOf(tool.slug)} className="line" style={{ gridTemplateColumns: "minmax(0, 1fr)", padding: "10px 0" }}>
                <span className="gb-b">{tl(tool.labelKey)}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
