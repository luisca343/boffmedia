"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { BkIcon } from "./BkIcon"
import { GHOST } from "./classes"

const DISMISSED = "bidkea.mudanza.ok"

/**
 * The dashed note that tells returning players the outfits and the helmet moved to Pull&Bewear.
 * «Entendido» stores a flag and it stays gone. Not drawn while searching, nor at in-game height
 * (<= 520 high), where the grid needs the room (RF-10).
 */
export function MudanzaNote({ searching }: { searching: boolean }) {
  const t = useTranslations("bidkea.catalogo.mudanza")
  // Hidden until storage is read, so a dismissed note never flashes on load.
  const [show, setShow] = useState(false)

  useEffect(() => {
    try {
      setShow(window.localStorage.getItem(DISMISSED) !== "1")
    } catch {
      setShow(true)
    }
  }, [])

  if (!show || searching) return null

  const dismiss = () => {
    setShow(false)
    try {
      window.localStorage.setItem(DISMISSED, "1")
    } catch {
      // Without storage it comes back next visit; nothing else depends on it.
    }
  }

  return (
    <div className="mb-3.5 flex items-center gap-2.5 border border-dashed border-bk-dim py-1.5 pl-3 pr-1.5 text-[13px] bkq-short:hidden">
      <BkIcon name="box" />
      <span className="flex-1">{t.rich("text", { b: (chunk) => <b className="font-extrabold">{chunk}</b> })}</span>
      <button type="button" className={GHOST} onClick={dismiss}>
        {t("ok")}
      </button>
    </div>
  )
}
