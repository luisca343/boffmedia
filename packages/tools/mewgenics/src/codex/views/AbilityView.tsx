"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel } from "../../MewAtoms"
import { MewTag } from "../../mew-kit"
import { MewData, select } from "../../mew-store"
import { mewAmount, mewHuman } from "../../mew-util"
import { mewMana } from "../../record-face"
import { MewEffects, MewRef, MewRefList } from "../MewRefs"
import { getTargetMode, abilityRange, elementName } from "./ability-format"
import { MewAbilityInline } from "./inline"
import { MewDesc, MewFacts, MewHero, MewUpgrade, rows, type ViewProps } from "./scaffold"

export function AbilityView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const cost = rec.cost || {}
  const tgt = rec.target || {}
  const dmg = rec.dmg || {}
  const mana = mewMana("abilities", rec)
  const usedBy = React.useMemo(() => MewData.select.abilityUsedBy(rec.id), [rec.id])
  const chained = [rec.chain, rec.sub].filter(Boolean) as string[]
  // The game files the upgraded spell as its own record, "<id>2".
  const up = select.ability(`${rec.id}2`)
  const upMana = up ? mewMana("abilities", up) : null

  return (
    <>
      <MewHero cat="abilities" rec={rec} />
      <MewDesc>{rec.desc}</MewDesc>
      {up?.desc && <MewUpgrade note={upMana != null && upMana !== mana ? `${t("label.mana")} ${upMana}` : null}>{up.desc}</MewUpgrade>}
      <MewPanel title={t("panel.sheet")}>
        <MewFacts
          rows={rows([
            mana != null && { label: t("label.mana"), value: mana },
            cost.act_points != null && { label: t("label.actPoints"), value: cost.act_points },
            !!cost.move_points && { label: t("label.movePoints"), value: cost.move_points },
            cost.requires_hp_threshold != null && { label: t("label.hpThreshold"), value: cost.requires_hp_threshold },
            tgt.target_mode && { label: t("label.target"), value: getTargetMode(t)[tgt.target_mode] || mewHuman(tgt.target_mode) },
            abilityRange(tgt) && { label: t("label.range"), value: abilityRange(tgt) },
            !!tgt.max_aoe && { label: t("label.area"), value: `${tgt.min_aoe || 0}–${tgt.max_aoe}` },
            dmg.damage != null && String(dmg.damage) !== "0" && { label: t("label.damage"), value: mewAmount(dmg.damage) },
            dmg.heal != null && { label: t("label.heal"), value: mewAmount(dmg.heal) },
            dmg.self != null && { label: t("label.selfDmg"), value: mewAmount(dmg.self) },
            dmg.splash != null && { label: t("label.splash"), value: mewAmount(dmg.splash) },
            !!dmg.elements?.length && { label: t("label.elements"), value: dmg.elements.map((e) => elementName(t, e)).join(", ") },
            rec.variant_of && { label: t("panel.variantOf"), value: <MewRef id={rec.variant_of} cat="abilities" onNav={onNav} /> },
          ])}
        />
      </MewPanel>
      {dmg.effects && Object.keys(dmg.effects).length > 0 && <MewPanel title={t("label.applies")}><MewEffects map={dmg.effects} onNav={onNav} /></MewPanel>}
      {rec.bonus && Object.keys(rec.bonus).length > 0 && <MewPanel title={t("panel.grantsPassives")}><MewEffects map={rec.bonus} onNav={onNav} /></MewPanel>}
      {chained.length > 0 && <MewPanel title={t("panel.chainsWith")}>{chained.map((id) => <MewAbilityInline key={id} id={id} onNav={onNav} />)}</MewPanel>}
      {usedBy.chars.length > 0 && <MewPanel title={t("panel.usedBy")} count={usedBy.chars.length}><MewRefList ids={usedBy.chars.map((c) => c.id)} cat="characters" onNav={onNav} cap={10} /></MewPanel>}
      {Array.isArray(rec.tags) && rec.tags.length > 0 && <MewPanel title={t("panel.tags")}><div className="mp-slips">{rec.tags.map((x) => <MewTag key={x}>{mewHuman(x)}</MewTag>)}</div></MewPanel>}
    </>
  )
}
