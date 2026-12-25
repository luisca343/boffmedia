"use client"

import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel, MewNote } from "../../MewAtoms"
import { mewBodyPartLabel, mewStatModLabel } from "../../mew-util"
import { MewEffects } from "../MewRefs"
import { MewDesc, MewFacts, MewHero, modRows, rows, type ViewProps } from "./scaffold"

export function MutationView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const mods = modRows(rec.statMods, (k) => mewStatModLabel(t, k))
  const passives = rec.passives && Object.keys(rec.passives).length > 0
  return (
    <>
      <MewHero cat="mutations" rec={rec} />
      <MewDesc>{rec.desc}</MewDesc>
      <MewPanel title={t("panel.sheet")}>
        <MewFacts rows={rows([rec.body_part && { label: t("label.bodyPart"), value: mewBodyPartLabel(t, String(rec.body_part)) }, ...mods])} />
      </MewPanel>
      {passives && <MewPanel title={t("panel.passivesGranted")}><MewEffects map={rec.passives} onNav={onNav} /></MewPanel>}
      {!mods.length && !passives && !rec.desc && <MewNote>{t("label.lookOnly")}</MewNote>}
    </>
  )
}
