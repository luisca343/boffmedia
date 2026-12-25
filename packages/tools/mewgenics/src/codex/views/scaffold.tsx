"use client"

import * as React from "react"
import { lockScrollport } from "../../scrollport"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { Modal } from "@boffmedia/ui"
import { MewText } from "../../MewAtoms"
import { mewCatKey, type MewRec } from "../../mew-util"
import { MewArt, MewBadges, useMewArt } from "../../paper"
import { mewBadges, mewMana, mewName, mewSpotColor } from "../../record-face"
import type { NavFn } from "../MewRefs"

// Shared building blocks for the record sheets. Each category view composes
// these so the per-category files stay focused on their own data shaping (SRP).
// Views return fragments: the sheet (`MewSheet`) is the paper they are laid on.

/** Every detail view receives the selected record + the codex navigator. */
export type ViewProps = { rec: MewRec; onNav: NavFn }

export type Row = { label: string; value: React.ReactNode }
/** Filter falsy conditional rows down to real `Row`s (for `cond && {…}` lists). */
export function rows(list: unknown[]): Row[] {
  return list.filter((r): r is Row => !!r && typeof r === "object")
}
export function num(rec: MewRec, k: string): number | null {
  const v = rec[k]
  return typeof v === "number" ? v : null
}

/** A stat map as signed form rows. */
export function modRows(map: Record<string, unknown> | undefined, label: (k: string) => string): Row[] {
  return Object.entries(map || {}).map(([k, v]) => ({ label: label(k), value: (typeof v === "number" && v > 0 ? "+" : "") + String(v) }))
}

/** The form: label, dotted leader, value. */
export function MewFacts({ rows: r }: { rows: Row[] }) {
  if (!r.length) return null
  return (
    <div className="mp-facts">
      {r.map((row, i) => (
        <div className="mp-fact" key={i}><span className="mp-cap">{row.label}</span><i className="mp-ldr" /><b>{row.value}</b></div>
      ))}
    </div>
  )
}

/** Head of the sheet: the entry on its pedestal, under a spotlight. */
export function MewHero({ cat, rec, title, media }: { cat: string; rec: MewRec; title?: string; media?: React.ReactNode }) {
  const t = useToolT(MEWGENICS_NS)
  const [zoom, setZoom] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const { art, tint, onError } = useMewArt(cat, rec)
  const mana = mewMana(cat, rec)
  const name = title || mewName(t, cat, rec)

  // Modal owns Escape, the focus trap and returning focus to the trigger; this
  // only keeps the scrollport lock the launcher needs (see lockScrollport).
  React.useEffect(() => (zoom ? lockScrollport(triggerRef.current) : undefined), [zoom])

  const icon = (
    <>
      <MewArt cat={cat} rec={rec} />
      {mana != null && <span className="mp-manab">{mana}</span>}
    </>
  )
  return (
    <>
      <div className="mp-chead">
        <span className="mp-cone" style={{ backgroundColor: mewSpotColor(cat, rec) ?? "var(--mwp-mana)" }} aria-hidden />
        <div className="mp-pedestal">
          <span className="mp-floor" aria-hidden />
          {art && !tint
            ? <button ref={triggerRef} type="button" className="mp-cicon" onClick={() => setZoom(true)} aria-label={t("common.openLightbox")}>{icon}</button>
            : <div className="mp-cicon">{icon}</div>}
        </div>
        <div className="mp-chead-t">
          <span className="mp-kick">{t(mewCatKey(cat, "singular"))}</span>
          <h2 className="mp-cname">{name}</h2>
          <div className="mp-tags"><MewBadges tag list={mewBadges(t, cat, rec)} /></div>
        </div>
      </div>
      {media}
      <Modal open={zoom && !!art} onClose={() => setZoom(false)} title={name} size="lg" className="mew-skin mew-lightbox">
        <img src={art ?? undefined} alt={name} className="mew-lightbox__art" onError={onError} />
      </Modal>
    </>
  )
}

/** Framed art under the head: portraits, furniture renders. Steps aside when
 *  the picture will not load, rather than framing a broken-file glyph. */
export function MewHeroMedia({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = React.useState(false)
  React.useEffect(() => setFailed(false), [src])
  if (failed) return null
  return <div className="mp-plate"><img src={src} alt={alt} onError={() => setFailed(true)} /></div>
}

/** What the entry says, in a speech balloon hanging from the head. */
export function MewDesc({ children }: { children?: string }) {
  if (!children || /^[A-Z_]+$/.test(children)) return null
  return <p className="mp-cdesc mp-bubble"><MewText>{children}</MewText></p>
}

/** What it turns into: a dashed slip pinned under the balloon. */
export function MewUpgrade({ note, children }: { note?: React.ReactNode; children: string }) {
  const t = useToolT(MEWGENICS_NS)
  return (
    <div className="mp-cup">
      <div className="mp-cap"><span>{t("fiche.upgraded")}</span><span>{note}</span></div>
      <p className="mp-cdesc"><MewText>{children}</MewText></p>
    </div>
  )
}

export function MewSubLabel({ children, n }: { children: React.ReactNode; n?: number }) {
  return <span className="mp-cap">{children}{n != null && ` · ${n}`}</span>
}
