"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "./i18n"
import { cn } from "@boffmedia/ui"
import { MEW, mewFill, mewIsRawKey, mewTokenLabelI18n } from "./mew-util"
import { mewTokenSrc } from "./mew-art"
import { MewGlyph, MewHeading } from "./paper"
import { mewStatLong } from "./record-face"

// The pieces a record sheet is written with: tokened text, stat bars, the
// section and the pencilled aside.

function MewTok({ v }: { v: string }) {
  const t = useToolT(MEWGENICS_NS)
  const label = mewTokenLabelI18n(t, v)
  if (!mewTokenSrc(v)) return <b>{label}</b>
  return <span title={label}><MewGlyph name={v} inline /><span className="sr-only">{label}</span></span>
}

/** Game text: `[img:token]` becomes the game's icon, `{placeholder}` a blank. */
export function MewText({ children, className }: { children?: React.ReactNode; className?: string }) {
  const t = useToolT(MEWGENICS_NS)
  const raw = children == null ? "" : String(children).replace(/\[\/?s[^\]]*\]/g, "").trim()
  if (!raw || mewIsRawKey(raw)) return null
  return (
    <span className={cn("mp-text", className)}>
      {raw.split(/\n/).map((ln, li) => (
        <span key={li}>
          {mewFill(t, ln).map((seg, i) => (seg.t === "img" ? <MewTok key={i} v={seg.v} /> : <React.Fragment key={i}>{seg.v}</React.Fragment>))}
        </span>
      ))}
    </span>
  )
}

export function MewStats({ stats, max = 10 }: { stats?: Record<string, number>; max?: number }) {
  const t = useToolT(MEWGENICS_NS)
  if (!stats) return null
  const base = MEW.meta.STATS.map((s) => ({ ...s, v: stats[s.key] }))
  if (stats.luck != null) base.push({ key: "luck", code: "lck", v: stats.luck })
  const rows = base.filter((s) => s.v != null)
  if (!rows.length) return null
  return (
    <div className="mp-statbars">
      {rows.map((s) => (
        <div className="mp-sb" key={s.key} title={`${mewStatLong(t, s.code)}: ${s.v}`}>
          <span><MewGlyph name={s.code} /> {t(`stat.${s.code}`)}</span>
          <span className="mp-track"><span className="mp-fill" style={{ width: `${Math.max(0, Math.min(100, (s.v / max) * 100))}%` }} /></span>
          <span>{s.v}</span>
        </div>
      ))}
    </div>
  )
}

export function MewPanel({ title, count, children }: { title?: string; count?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="mp-sec">
      {title && <MewHeading level={3} title={title} note={count} />}
      {children}
    </section>
  )
}

export function MewNote({ children }: { children?: React.ReactNode }) {
  return <p className="mp-aside">{children}</p>
}
