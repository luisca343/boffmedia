"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel, MewStats } from "../../MewAtoms"
import { mewPortraitSrc } from "../../mew-art"
import { MewData } from "../../mew-store"
import { MEW_UNIT_TYPES, mewFactionLabel, mewHuman } from "../../mew-util"
import { MewEffects, MewRef, MewRefList } from "../MewRefs"
import { MewAbilityInline } from "./inline"
import { MewDesc, MewFacts, MewHero, MewHeroMedia, MewSubLabel, rows, type ViewProps } from "./scaffold"

export function CharacterView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const maps = React.useMemo(() => MewData.select.characterToMaps(rec.id), [rec.id])
  const portrait = React.useMemo(() => mewPortraitSrc(rec.id), [rec.id])

  return (
    <>
      <MewHero cat="characters" rec={rec} media={portrait ? <MewHeroMedia src={portrait} alt={rec.name} /> : undefined} />
      <MewDesc>{rec.tip}</MewDesc>
      <MewPanel title={t("panel.sheet")}>
        <MewFacts
          rows={rows([
            rec.hp != null && { label: t("label.hp"), value: rec.hp },
            rec.move != null && { label: t("label.move"), value: rec.move },
            rec.faction && { label: t("label.faction"), value: mewFactionLabel(t, rec.faction) },
            rec.type && { label: t("label.type"), value: MEW_UNIT_TYPES.includes(rec.type) ? t(`data.unit.${rec.type}`) : mewHuman(rec.type) },
            rec.champ != null && { label: t("label.canBeChamp"), value: rec.champ ? t("label.yes") : t("label.no") },
            rec.variant_of && { label: t("panel.variantOf"), value: <MewRef id={rec.variant_of} cat="characters" onNav={onNav} /> },
          ])}
        />
        <MewStats stats={rec.stats} />
      </MewPanel>
      {(rec.atk || (rec.spells && rec.spells.length > 0)) && (
        <MewPanel title={t("panel.combat")}>
          {rec.atk && <><MewSubLabel>{t("label.attack")}</MewSubLabel><MewAbilityInline id={rec.atk} onNav={onNav} /></>}
          {rec.spells && rec.spells.length > 0 && <><MewSubLabel n={rec.spells.length}>{t("label.spells")}</MewSubLabel><MewRefList ids={rec.spells} cat="abilities" onNav={onNav} /></>}
        </MewPanel>
      )}
      {rec.passives && Object.keys(rec.passives).length > 0 && <MewPanel title={t("panel.traitsPassives")}><MewEffects map={rec.passives} onNav={onNav} /></MewPanel>}
      {rec.equipment && Object.keys(rec.equipment).length > 0 && <MewPanel title={t("panel.equipment")}><MewEffects map={rec.equipment} onNav={onNav} /></MewPanel>}
      {maps.length > 0 && <MewPanel title={t("panel.appearsIn")}><MewRefList ids={maps.map((m) => m.id)} cat="maps" onNav={onNav} /></MewPanel>}
    </>
  )
}
