"use client"

import * as React from "react"
import { cn } from "@boffmedia/ui"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { select } from "../mew-store"
import { mewHuman, mewIsRawToken, type MewRec } from "../mew-util"
import { MewIconTile } from "../paper"
import { mewIsPage } from "./codex-config"

// References between records: an id becomes the thing itself (its tile, or a
// handwritten slip for places and classes) and opens it.

export type NavFn = (cat: string, id: string) => void

function resolve(id: string, cat?: string): { cat: string; rec: MewRec } | null {
  const target = cat || select.catOf(id)
  if (!target) return null
  const rec = select.get(target, id) || (target === "characters" ? select.char(id) : null)
  if (!rec) return null
  return { cat: target, rec: mewIsRawToken(rec.name) ? { ...rec, name: mewHuman(rec.id) } : rec }
}

/** One reference as a handwritten slip; plain text when it leads nowhere. */
export function MewRef({ id, cat, label, onNav, note }: { id: string; cat?: string; label?: string; onNav?: NavFn; note?: string }) {
  const t = useToolT(MEWGENICS_NS)
  const hit = resolve(id, cat)
  const raw = label || hit?.rec.name || select.name(id)
  const name = mewIsRawToken(raw) ? mewHuman(id) : raw
  const text = note ? `${name} ${note}` : name
  if (!hit || !onNav) return <span className="mp-zl mp-dead" title={t("label.noRef")}>{text}</span>
  return <button type="button" className="mp-zl" onClick={() => onNav(hit.cat, hit.rec.id)}>{text}</button>
}

/** A list of references: tiles for things with a sheet, slips for pages. */
export function MewRefList({ ids = [], cat, onNav, cap }: { ids?: (string | undefined | null)[]; cat?: string; onNav?: NavFn; cap?: number }) {
  const t = useToolT(MEWGENICS_NS)
  const all = ids.filter(Boolean) as string[]
  if (!all.length) return null
  const list = cap ? all.slice(0, cap) : all
  const more = all.length - list.length
  const tiles: React.ReactNode[] = []
  const slips: React.ReactNode[] = []
  list.forEach((id, i) => {
    const hit = resolve(id, cat)
    if (hit && onNav && !mewIsPage(hit.cat)) tiles.push(<MewIconTile key={id + i} cat={hit.cat} rec={hit.rec} onOpen={() => onNav(hit.cat, hit.rec.id)} />)
    else slips.push(<MewRef key={id + i} id={id} cat={cat} onNav={onNav} />)
  })
  return (
    <>
      {tiles.length > 0 && <div className="mp-strip">{tiles}</div>}
      {slips.length > 0 && <div className="mp-slips">{slips}</div>}
      {more > 0 && <span className="mp-aside">{t("common.moreCount", { n: more })}</span>}
    </>
  )
}

const fmt = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n)

/** An effect's value: a number, a word, a reference, or a map of the same. */
export function MewEffectVal({ v, onNav }: { v: unknown; onNav?: NavFn }): React.ReactElement | null {
  if (v == null || v === "") return null
  if (typeof v === "number") return <>{fmt(v)}</>
  if (typeof v === "string") return select.catOf(v) ? <MewRef id={v} onNav={onNav} /> : <>{mewHuman(v)}</>
  const parts: React.ReactNode[] = Array.isArray(v)
    ? v.map((x, i) => <MewEffectVal key={i} v={x} onNav={onNav} />)
    : Object.entries(v as Record<string, unknown>).map(([k, val]) => <span key={k}>{select.effect(k)?.rec.name ?? mewHuman(k)} <MewEffectVal v={val} onNav={onNav} /></span>)
  return <span className="mp-slips">{parts}</span>
}

/**
 * What a record grants or applies. Effects the codex explains are tiles with
 * the amount on their corner; the rest are lines of the form.
 */
export function MewEffects({ map, onNav }: { map?: Record<string, unknown>; onNav?: NavFn }) {
  const entries = map ? Object.entries(map) : []
  if (!entries.length) return null
  const tiles: React.ReactNode[] = []
  const lines: React.ReactNode[] = []
  entries.forEach(([k, v]) => {
    const eff = select.effect(k)
    const simple = typeof v === "number" || typeof v === "string" && /^[-+\dX]/.test(v)
    if (eff && onNav && simple) {
      tiles.push(<MewIconTile key={k} cat={eff.kind} rec={eff.rec} note={typeof v === "number" ? fmt(v) : String(v)} onOpen={() => onNav(eff.kind, eff.rec.id)} />)
      return
    }
    lines.push(
      <div className="mp-fact" key={k}>
        {eff && onNav ? <button type="button" className="mp-lnk mp-flush" onClick={() => onNav(eff.kind, eff.rec.id)}>{eff.rec.name}</button> : <span className="mp-cap">{mewHuman(k)}</span>}
        <i className="mp-ldr" />
        <b><MewEffectVal v={v} onNav={onNav} /></b>
      </div>,
    )
  })
  return (
    <>
      {tiles.length > 0 && <div className="mp-strip">{tiles}</div>}
      {lines.length > 0 && <div className={cn("mp-facts")}>{lines}</div>}
    </>
  )
}
