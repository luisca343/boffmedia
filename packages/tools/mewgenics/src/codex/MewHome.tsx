"use client"

import * as React from "react"
import { useToolT, useLocale, MEWGENICS_NS } from "../i18n"
import { GENETIC_PALETTES } from "../builder/builder-state"
import { MewCat, mewStoryCatAppearance } from "../cat"
import { MewData } from "../mew-store"
import { mewCatKey, type MewRec } from "../mew-util"
import { MewCollarDot, MewHeading, MewIconTile, MewMini } from "../paper"
import { MEW_COLLAR, mewCollarName } from "../record-face"
import { MEW_CODEX_CATS, mewFolded } from "./codex-config"
import type { MewCodexModel, MewHit } from "./useMewCodex"

const HERO_TAGS = ["abilities", "mutations", "items", "characters"]

/** The codex's front page: what it answers, where you were, and every way in. */
export function MewHome({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  const locale = useLocale()
  const { counts, recents, favourites, pickCat, open, sel, isFav } = codex
  const num = (n: number) => n.toLocaleString(locale)
  const events = (MewData.data.events || []).length

  const strip = (title: string, hits: MewHit[]) => hits.length > 0 && (
    <section className="mp-sec">
      <MewHeading title={title} />
      <div className="mp-strip">
        {hits.map((h) => (
          <MewIconTile key={`${h.cat}:${h.rec.id}`} cat={h.cat} rec={h.rec} active={sel?.cat === h.cat && sel.id === h.rec.id} favorite={isFav(h.cat, h.rec)} onOpen={() => open(h.cat, h.rec.id)} />
        ))}
      </div>
    </section>
  )

  return (
    <>
      <section className="mp-hero">
        <div>
          <span className="mp-kick">{t("home.kicker")}</span>
          <h2 className="mp-hero-t">{t("home.title")}</h2>
          <p className="mp-hero-p">{t("home.lead")}</p>
          <div className="mp-ctags">
            {HERO_TAGS.map((c) => (
              <button key={c} type="button" className="mp-ctag" onClick={() => pickCat(c)}><b>{num(counts[c] ?? 0)}</b><span>{t(mewCatKey(c, "label"))}</span></button>
            ))}
            <button type="button" className="mp-ctag" onClick={() => pickCat("events")}><b>{num(events)}</b><span>{t(mewCatKey("events", "label"))}</span></button>
          </div>
        </div>
        <HeroCats />
      </section>

      {!recents.length && !favourites.length && <p className="mp-note-p">{t("home.first")}</p>}
      {strip(t("home.recents"), recents)}
      {strip(t("home.favourites"), favourites)}

      <section className="mp-sec">
        <MewHeading title={t("home.explore")} note={t("home.sections", { n: MEW_CODEX_CATS.length })} />
        <div className="mp-cards">
          {MEW_CODEX_CATS.map((c) => (
            <button key={c} type="button" className="mp-kcard" onClick={() => pickCat(c)}>
              <span className="mp-arts">{samples(c).map((r) => <MewMini key={r.id} cat={c} rec={r} />)}</span>
              <span className="mp-ksign">{t(mewCatKey(c, "label"))}</span>
              <span className="mp-kmeta">
                <span className="mp-ctag mp-s"><b>{num(counts[c] ?? 0)}</b></span>
                <span className="mp-kd">{t(mewCatKey(c, "desc"))}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="mp-sec">
        <MewHeading title={t("home.collars")} />
        <div className="mp-collarrow">
          {Object.keys(MEW_COLLAR).map((id) => (
            <button key={id} type="button" className="mp-cpill" onClick={() => open("classes", id)}>
              <MewCollarDot id={id} />
              <span className="mp-ksign">{mewCollarName(id)}</span>
              <span className="mp-ctag mp-s"><b>{t("home.spells", { n: (MewData.data.classes || []).find((c) => c.id === id)?.abilities?.length ?? 0 })}</b></span>
            </button>
          ))}
        </div>
      </section>
    </>
  )
}

/** Four pieces of real art for a category's sign, skipping what ships none. */
function samples(cat: string): MewRec[] {
  const list = MewData.data[cat] || []
  const seen = new Set<string>()
  const drawn = list.filter((r) => {
    if (mewFolded(r)) return false
    if (cat === "characters" ? !r.hasSprite : cat === "abilities" ? !r.icon || !r.collar : cat === "items" || cat === "passives" ? !r.icon : false) return false
    // Variants reuse one picture: four of the same bird say nothing.
    const key = String(r.icon || r.sprite || r.id)
    return !seen.has(key) && !!seen.add(key)
  })
  // Spread over the list, so the sign shows what is in it and not one family.
  return [0.12, 0.34, 0.57, 0.8].map((p) => drawn[Math.floor(drawn.length * p)]).filter(Boolean)
}

/** Four of the game's own cats on the checkerboard. */
function HeroCats() {
  const cats = React.useMemo(() => {
    // Only coats a stray can have: the special ones are mostly silhouettes.
    const all = ((MewData.data.story_cats || []) as MewRec[]).filter((c) => (c.palette ?? 99) < GENETIC_PALETTES)
    return [0.08, 0.33, 0.58, 0.83].map((p) => all[Math.floor(all.length * p)]).filter(Boolean)
  }, [])
  return (
    <div className="mp-hero-r" aria-hidden>
      <span className="mp-cone" />
      <span className="mp-floor" />
      {cats.map((c, i) => {
        const look = mewStoryCatAppearance(c as Record<string, unknown>)
        return <span key={c.id} className={`mp-fcat mp-fc${i}`}><MewCat parts={look.parts} palette={look.palette} size={124} background="transparent" tightFit bare /></span>
      })}
    </div>
  )
}
