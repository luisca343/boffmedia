"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { select } from "../../mew-store"
import { mewAmount, mewHuman, type MewRec } from "../../mew-util"
import { MewMini } from "../../paper"
import { mewMana, mewPlain } from "../../record-face"
import { MewRef, type NavFn } from "../MewRefs"
import { getTargetMode, abilityRange } from "./ability-format"

/** A 1:1 reference written out: art, name, what it does and its key numbers. */
function InlineRow({ cat, rec, name, facts, onNav }: { cat: string; rec: MewRec; name: string; facts: (string | false | null | undefined)[]; onNav: NavFn }) {
  const t = useToolT(MEWGENICS_NS)
  const text = mewPlain(t, rec, 110)
  const line = facts.filter(Boolean).join(" · ")
  return (
    <button type="button" className="mp-slot" onClick={() => onNav(cat, rec.id)}>
      <MewMini cat={cat} rec={rec} />
      <span className="mp-ct">
        <b>{name}</b>
        {text && <span className="mp-txt">{text}</span>}
        {line && <span className="mp-v">{line}</span>}
      </span>
    </button>
  )
}

export function MewAbilityInline({ id, onNav, label }: { id: string; onNav: NavFn; label?: string }) {
  const t = useToolT(MEWGENICS_NS)
  const ab = select.get("abilities", id)
  if (!ab) return <span><MewRef id={id} cat="abilities" onNav={onNav} label={label} /></span>
  const tgt = ab.target || {}
  const dmg = ab.dmg || {}
  const mana = mewMana("abilities", ab)
  const range = abilityRange(tgt)
  const effects = dmg.effects ? Object.keys(dmg.effects).slice(0, 3).map((k) => select.effect(k)?.rec.name ?? mewHuman(k)).join(", ") : ""
  return (
    <InlineRow
      cat="abilities"
      rec={ab}
      name={label || ab.name}
      onNav={onNav}
      facts={[
        mana != null && `${t("label.mana")} ${mana}`,
        tgt.target_mode && (getTargetMode(t)[tgt.target_mode] || mewHuman(tgt.target_mode)),
        range && `${t("inline.rangeAbbr")} ${range}`,
        dmg.damage != null && String(dmg.damage) !== "0" && `${t("inline.damageAbbr")} ${mewAmount(dmg.damage)}`,
        dmg.heal != null && `${t("inline.healAbbr")} ${mewAmount(dmg.heal)}`,
        effects && `${t("inline.appliesAbbr")} ${effects}`,
      ]}
    />
  )
}
