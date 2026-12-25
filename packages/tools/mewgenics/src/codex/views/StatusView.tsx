"use client"

import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel, MewNote } from "../../MewAtoms"
import { MewTag } from "../../mew-kit"
import { mewStatModLabel } from "../../mew-util"
import { MewEffects } from "../MewRefs"
import { MewDesc, MewFacts, MewHero, modRows, rows, type ViewProps } from "./scaffold"

const mapOf = (v: unknown) => (typeof v === "object" && v !== null && Object.keys(v).length ? (v as Record<string, unknown>) : null)

export function StatusView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const effects = mapOf(rec.effects)
  const passives = mapOf(rec.passives)
  const facts = rows([typeof rec.value === "number" && { label: t("label.eliteValue"), value: rec.value }, ...modRows(rec.statMods, (k) => mewStatModLabel(t, k))])
  return (
    <>
      <MewHero cat="statuses" rec={rec} />
      <MewDesc>{rec.desc}</MewDesc>
      {(rec.elite_type === "boss" || rec.unique === true) && (
        <div className="mp-slips">
          {rec.elite_type === "boss" && <MewTag tone="warn">{t("label.bossLabel")}</MewTag>}
          {rec.unique === true && <MewTag tone="good">{t("label.unique")}</MewTag>}
        </div>
      )}
      {facts.length > 0 && <MewPanel title={t("panel.sheet")}><MewFacts rows={facts} /></MewPanel>}
      {(effects || passives) && (
        <MewPanel title={t("panel.effects")}>
          {effects && <MewEffects map={effects} onNav={onNav} />}
          {passives && <MewEffects map={passives} onNav={onNav} />}
        </MewPanel>
      )}
      {!facts.length && !effects && !passives && !rec.desc && <MewNote>{t("label.noData")}</MewNote>}
    </>
  )
}
