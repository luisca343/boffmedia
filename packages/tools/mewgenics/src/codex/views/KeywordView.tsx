"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewNote, MewPanel, MewText } from "../../MewAtoms"
import { MewData } from "../../mew-store"
import { MewRefList } from "../MewRefs"
import { MewDesc, MewHero, type ViewProps } from "./scaffold"

export function KeywordView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const usable = (v?: string) => !!v && !/^[A-Z_]+$/.test(v)
  const blocks = [
    { label: t("label.stackPos"), v: rec.tipPos },
    { label: rec.nameNeg ? t("label.stackNegNamed", { name: rec.nameNeg }) : t("label.stackNeg"), v: rec.tipNeg },
    { label: t("label.stackNone"), v: rec.tipLess },
  ].filter((b) => usable(b.v))
  const appliedBy = React.useMemo(() => MewData.select.keywordAppliedBy(rec.id), [rec.id])

  return (
    <>
      <MewHero cat="keywords" rec={rec} />
      <MewDesc>{rec.tip}</MewDesc>
      {blocks.map((b) => <MewPanel key={b.label} title={b.label}><p><MewText>{b.v}</MewText></p></MewPanel>)}
      {!usable(rec.tip) && !blocks.length && <MewNote>{t("label.noStatusDesc")}</MewNote>}
      {appliedBy.length > 0 && <MewPanel title={t("panel.appliedBy")} count={appliedBy.length}><MewRefList ids={appliedBy.map((a) => a.id)} cat="abilities" onNav={onNav} cap={12} /></MewPanel>}
    </>
  )
}
