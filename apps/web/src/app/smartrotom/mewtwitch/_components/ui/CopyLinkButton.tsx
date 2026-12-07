"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Button } from "./Button"
import { LinkIcon } from "./icons"

/**
 * "Copiar enlace": writes the URL to the clipboard and says so for 2 s in a
 * role=status line. When the clipboard refuses, the visible URL text (the
 * element with `selectTargetId`) is selected and the status asks the viewer
 * to copy it.
 */
export function CopyLinkButton({ url, selectTargetId }: { url: string; selectTargetId?: string }) {
  const t = useTranslations("mewtwitch.copyLink")
  const [status, setStatus] = useState<"idle" | "done" | "manual">("idle")
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const flash = (next: "done" | "manual") => {
    setStatus(next)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus("idle"), next === "done" ? 2000 : 6000)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      flash("done")
    } catch {
      const el = selectTargetId ? document.getElementById(selectTargetId) : null
      if (el) {
        const range = document.createRange()
        range.selectNodeContents(el)
        const sel = window.getSelection()
        sel?.removeAllRanges()
        sel?.addRange(range)
      }
      flash("manual")
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button variant="outline" onClick={copy}>
        <LinkIcon size={16} />
        {t("label")}
      </Button>
      <span role="status" className="text-mtw-meta text-mtw-ink-2">
        {status === "done" ? t("done") : status === "manual" ? t("manual") : ""}
      </span>
    </span>
  )
}
