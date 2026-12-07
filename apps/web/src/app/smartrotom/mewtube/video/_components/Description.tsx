"use client"

import { useId, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, cx } from "../../_components/ui"

const LONG_TEXT = 220

/** Description box (r14 surface). Collapsed to three lines with "Mostrar más" when it is long; absent when empty. */
export function Description({ text }: { text?: string }) {
  const t = useTranslations("mewtube.watch")
  const [open, setOpen] = useState(false)
  const id = useId()
  const body = text?.trim()
  if (!body) return null
  const long = body.length > LONG_TEXT || body.split("\n").length > 3
  return (
    <section className="flex flex-col gap-2 rounded-mtb-xl bg-mtb-surface px-5 py-4">
      <p
        id={id}
        className={cx("m-0 whitespace-pre-line text-mtb-body text-mtb-ink-2 [overflow-wrap:anywhere]", !open && long && "line-clamp-3")}
      >
        {body}
      </p>
      {long && (
        <Button variant="text" className="self-start" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? t("showLess") : t("showMore")}
        </Button>
      )}
    </section>
  )
}
