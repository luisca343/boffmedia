"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel } from "../../MewAtoms"
import { MewTag } from "../../mew-kit"
import { MewData } from "../../mew-store"
import { mewHuman } from "../../mew-util"
import { MewEffects, MewRefList } from "../MewRefs"
import { MewDesc, MewFacts, MewHero, MewUpgrade, type ViewProps } from "./scaffold"

export function PassiveView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const granted = React.useMemo(() => MewData.select.passiveGrantedBy(rec.id), [rec.id])
  const ranks = rec.ranks || []

  return (
    <>
      <MewHero cat="passives" rec={rec} />
      <MewDesc>{rec.desc}</MewDesc>
      {ranks.filter((r) => r.r > 1 && r.desc).map((r) => <MewUpgrade key={r.r} note={t("label.rank", { n: r.r })}>{r.desc!}</MewUpgrade>)}
      {rec.shield != null && <MewPanel title={t("panel.sheet")}><MewFacts rows={[{ label: t("label.shield"), value: rec.shield }]} /></MewPanel>}
      {rec.base && Object.keys(rec.base).length > 0 && <MewPanel title={t("panel.baseEffect")}><MewEffects map={rec.base} onNav={onNav} /></MewPanel>}
      {ranks.filter((r) => r.r > 1 && r.passives && Object.keys(r.passives).length).map((r) => (
        <MewPanel key={r.r} title={t("label.rank", { n: r.r })}><MewEffects map={r.passives} onNav={onNav} /></MewPanel>
      ))}
      {granted.recs.length > 0 && <MewPanel title={t("panel.grantedBy")} count={granted.recs.length}><MewRefList ids={granted.recs.map((a) => a.id)} cat={granted.kind} onNav={onNav} cap={12} /></MewPanel>}
      {Array.isArray(rec.tags) && rec.tags.length > 0 && <MewPanel title={t("panel.tags")}><div className="mp-slips">{rec.tags.map((x) => <MewTag key={x}>{mewHuman(x)}</MewTag>)}</div></MewPanel>}
    </>
  )
}
