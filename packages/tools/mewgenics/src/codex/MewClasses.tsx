"use client"

import * as React from "react"
import { cn } from "@boffmedia/ui"
import { useToolT, useLocale, MEWGENICS_NS } from "../i18n"
import { MewLoading, MewSeg } from "../mew-kit"
import { MewData, select } from "../mew-store"
import type { MewRec } from "../mew-util"
import { MewCollarDot, MewGlyph, MewHeading, MewIconTile } from "../paper"
import { MewText } from "../MewAtoms"
import { MEW_COLLAR, MEW_STATS, mewCollarColor, mewCollarGlyph, mewMana, mewStatLong } from "../record-face"
import type { MewCodexModel } from "./useMewCodex"

const BUCKETS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10+", "X"]
const FILTER_OF = ["0", "1–2", "1–2", "3–4", "3–4", "5–6", "5–6", "7+", "7+", "7+", "7+", "X"]
const GROUPS = ["attack", "defense", "move", "misc"]

/** The fourteen collars: pick a tag, read its class. */
export function MewClasses({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  const classes = (MewData.data.classes || []) as MewRec[]
  // The game's own order, then anything a patch adds.
  const list = React.useMemo(() => {
    const order = Object.keys(MEW_COLLAR)
    return classes.slice().sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99))
  }, [classes])
  const cls = list.find((c) => c.id === codex.page) ?? list[0]
  if (!cls) return null
  return (
    <div className="mp-split">
      <nav className="mp-crail" aria-label={t("classes.index")}>
        {list.map((c) => (
          <button key={c.id} type="button" aria-current={c.id === cls.id ? "page" : undefined} className={cn("mp-citem", c.id === cls.id && "mp-on")} onClick={() => codex.go({ page: c.id, sel: null })}>
            <MewCollarDot id={c.id} />{c.name}
          </button>
        ))}
      </nav>
      <div className="mp-main"><ClassSheet key={cls.id} codex={codex} cls={cls} /></div>
    </div>
  )
}

function ClassSheet({ codex, cls }: { codex: MewCodexModel; cls: MewRec }) {
  const t = useToolT(MEWGENICS_NS)
  const locale = useLocale()
  const { open, sel, isFav, abilitiesLoading } = codex
  const mods = (cls.statMods || {}) as Record<string, number>
  const grows = Array.isArray(cls.levelup) ? (cls.levelup as string[]) : []
  const abilities = (cls.abilities || []).map((id) => select.ability(id)).filter((r): r is MewRec => !!r)
  const costs = abilities.map((a) => mewMana("abilities", a)).filter((m): m is string => m != null)
  const numeric = costs.filter((m) => m !== "X").map(Number)
  const average = numeric.length ? (numeric.reduce((a, b) => a + b, 0) / numeric.length).toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : "—"
  const curve = BUCKETS.map((_, i) => costs.filter((m) => (m === "X" ? 11 : Math.min(10, Number(m))) === i).length)
  const top = Math.max(1, ...curve)
  const characters = select.classToCharacters(cls.id)

  const tiles = (cat: string, ids: string[] | undefined) => (ids || [])
    .map((id) => select.get(cat, id))
    .filter((r): r is MewRec => !!r)
    .map((r) => <MewIconTile key={r.id} cat={cat} rec={r} active={sel?.cat === cat && sel.id === r.id} favorite={isFav(cat, r)} onOpen={() => open(cat, r.id)} />)
  const toList = (filters: Record<string, string>) => codex.go({ cat: "abilities", page: null, sel: null, zone: null, q: "", sort: "default", filters: { collar: cls.id, ...filters } })

  const starters = [...tiles("abilities", Array.isArray(cls.basic) ? (cls.basic as string[]) : []), ...tiles("abilities", cls.starters)]
  const passives = tiles("passives", cls.passivePool)
  const weapon = cls.weapon ? tiles("items", [cls.weapon]) : []

  return (
    <>
      <header className="mp-chero">
        <span className="mp-cone" style={{ backgroundColor: mewCollarColor(cls.id) }} aria-hidden />
        <div className="mp-pedestal" aria-hidden>
          <span className="mp-floor" />
          <span className="mp-ctoken" style={{ backgroundColor: mewCollarColor(cls.id) }}><MewGlyph name={mewCollarGlyph(cls.id)} /></span>
        </div>
        <div className="mp-chead-t">
          <span className="mp-kick">{t("label.class")}</span>
          <h2>{cls.name}</h2>
          {cls.desc && <p className="mp-bubble"><MewText>{cls.desc}</MewText></p>}
          <div className="mp-kpis">
            <div className="mp-kpi"><b>{abilities.length}</b><span className="mp-cap">{t("label.abilities")}</span></div>
            <div className="mp-kpi"><b>{average}</b><span className="mp-cap">{t("classes.averageMana")}</span></div>
            <div className="mp-kpi"><b>{numeric.filter((n) => n === 0).length}</b><span className="mp-cap">{t("classes.free")}</span></div>
            <div className="mp-kpi"><b>{(cls.passivePool || []).length}</b><span className="mp-cap">{t("cat.passives.label")}</span></div>
          </div>
        </div>
      </header>

      <div className="mp-two">
        <section className="mp-box mp-sec">
          <MewHeading level={3} title={t("classes.collarStats")} note={grows.length ? `▲ ${t("classes.grows")}` : undefined} />
          <div className="mp-mods">
            {MEW_STATS.map((k) => {
              const v = mods[k] || 0
              return (
                <div key={k} className={cn("mp-mod", v > 0 && "mp-up", v < 0 && "mp-dn")} title={mewStatLong(t, k)}>
                  <MewGlyph name={k} />
                  <span className="mp-cap">{t(`stat.${k}`)}</span>
                  <b>{v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0"}</b>
                  {grows.includes(k) && <em aria-label={t("classes.grows")}>▲</em>}
                </div>
              )
            })}
          </div>
        </section>
        <section className="mp-box mp-sec">
          <MewHeading level={3} title={t("classes.curve")} />
          <div className="mp-curve">
            {BUCKETS.map((b, i) => (
              <button key={b} type="button" className="mp-cbar" onClick={() => toList({ mana: FILTER_OF[i] })} aria-label={`${t("label.mana")} ${b}: ${curve[i]}`}>
                <b>{curve[i]}</b>
                <span className="mp-col"><span style={{ height: `${Math.round((curve[i] / top) * 100)}%` }} /></span>
                <span>{b}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {weapon.length > 0 && <section className="mp-sec"><MewHeading level={3} title={t("panel.innateWeapon")} /><div className="mp-strip">{weapon}</div></section>}
      {starters.length > 0 && <section className="mp-sec"><MewHeading level={3} title={t("panel.starterAbilities")} /><div className="mp-strip">{starters}</div></section>}

      <section className="mp-sec">
        <MewHeading
          level={3}
          title={t("panel.abilityPool")}
          note={abilities.length || undefined}
          action={<button type="button" className="mp-lnk" onClick={() => toList({})}>{t("classes.filterCodex")}</button>}
        />
        {abilitiesLoading && !abilities.length ? <MewLoading label={t("roster.loadingAbilities")} /> : GROUPS.map((g) => {
          const ids = cls.groups?.[g] || []
          return ids.length ? (
            <div key={g} className="mp-sec">
              <span className="mp-cap">{t(`classGroup.${g}`)} · {ids.length}</span>
              <div className="mp-grid">{tiles("abilities", ids)}</div>
            </div>
          ) : null
        })}
      </section>

      {passives.length > 0 && <section className="mp-sec"><MewHeading level={3} title={t("cat.passives.label")} note={passives.length} /><div className="mp-grid">{passives}</div></section>}
      {characters.length > 0 && <section className="mp-sec"><MewHeading level={3} title={t("panel.classCharacters")} note={characters.length} /><div className="mp-grid">{tiles("characters", characters.map((c) => c.id))}</div></section>}
    </>
  )
}
