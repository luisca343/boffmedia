"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel, MewNote } from "../../MewAtoms"
import { select } from "../../mew-store"
import { mewStatModLabel } from "../../mew-util"
import { MewEffects, MewRefList } from "../MewRefs"
import { MewDesc, MewFacts, MewHero, modRows, type ViewProps } from "./scaffold"

export function SetView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const members = React.useMemo(() => (select.set(rec.id).members || []).map((m) => m.id), [rec.id])
  const mods = modRows(rec.statMods, (k) => mewStatModLabel(t, k))
  const passives = rec.passives && Object.keys(rec.passives).length > 0
  return (
    <>
      <MewHero cat="sets" rec={rec} />
      <MewDesc>{rec.desc}</MewDesc>
      {(mods.length > 0 || passives) && (
        <MewPanel title={t("panel.setBonus")} count={rec.pieces_required != null ? t("pop.setPieces", { n: rec.pieces_required }) : undefined}>
          <MewFacts rows={mods} />
          <MewEffects map={rec.passives} onNav={onNav} />
        </MewPanel>
      )}
      {members.length > 0 && <MewPanel title={t("panel.setMembers")} count={members.length}><MewRefList ids={members} cat="items" onNav={onNav} /></MewPanel>}
      {!members.length && !mods.length && !passives && !rec.desc && <MewNote>{t("label.noData")}</MewNote>}
    </>
  )
}
