"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { GpButton } from "@/app/smartrotom/gps/_components/ui"
import { MbIcon, type MbIconName } from "./icons"

/** One thing under way: what it is, what comes next and the button that helps with it. */
export type CurrentItem = {
  id: "job" | "tow" | "rental"
  icon: MbIconName
  title: string
  note: string
  figure: { value: string; label: string } | null
  action: { label: string; onClick: () => void }
  onOpen: () => void
}

/** «En curso»: the first of what is under way, at the foot of every section, and the rest one touch away. */
export function CurrentBar({ items }: { items: readonly CurrentItem[] }) {
  const t = useTranslations("movil.current")
  const [open, setOpen] = React.useState(false)
  const [first, ...rest] = items
  const listed = open && rest.length > 0
  React.useEffect(() => {
    if (!listed) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [listed])
  if (!first) return null
  return (
    <section className="mb-now" aria-label={t("label")}>
      <button type="button" className="mb-now-main" onClick={first.onOpen}>
        <Plate id={first.id} icon={first.icon} />
        <span>
          <b>{first.title}</b>
          <small>{first.note}</small>
        </span>
      </button>
      {first.figure ? (
        <p className="mb-now-figure">
          <b>{first.figure.value}</b>
          <small>{first.figure.label}</small>
        </p>
      ) : null}
      <GpButton onClick={first.action.onClick}>{first.action.label}</GpButton>
      {rest.length > 0 ? (
        <button type="button" className="mb-now-more" aria-expanded={listed} aria-controls="mb-now-rest" aria-label={t("more", { count: rest.length })} onClick={() => setOpen(!open)}>
          +{rest.length}
          <MbIcon name="up" />
        </button>
      ) : null}
      {listed ? (
        <div id="mb-now-rest" className="mb-now-rest">
          <h3>{t("rest")}</h3>
          {rest.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setOpen(false)
                item.onOpen()
              }}
            >
              <Plate id={item.id} icon={item.icon} />
              <span>
                <b>{item.title}</b>
                <small>{[item.note, item.figure ? `${item.figure.value} ${item.figure.label}` : ""].filter(Boolean).join(", ")}</small>
              </span>
              <MbIcon name="next" />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}

/** The plate of each kind, in the colour its signs have. */
export function Plate({ id, icon }: { id: CurrentItem["id"]; icon: MbIconName }) {
  return (
    <span className="mb-plate" data-kind={id}>
      <MbIcon name={icon} />
    </span>
  )
}
