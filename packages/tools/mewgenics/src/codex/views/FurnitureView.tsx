"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel, MewNote } from "../../MewAtoms"
import { MewTag } from "../../mew-kit"
import { mewHuman, mewStatModLabel } from "../../mew-util"
import { mewFurnitureArt } from "../../mew-art"
import { MewData } from "../../mew-store"
import { MewRefList } from "../MewRefs"
import { MewDesc, MewFacts, MewHero, MewHeroMedia, modRows, type ViewProps } from "./scaffold"

const ROOM = ["comfort", "appeal", "stimulation", "evolution", "health"]

export function FurnitureView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const facts = modRows(rec.stats, (k) => (ROOM.includes(k) ? t(`label.${k}`) : mewStatModLabel(t, k)))
  const art = mewFurnitureArt(rec.id)

  // Set family: the game's own `set` field when present (220 records), else
  // the id-prefix heuristic ("set_80s_*" → "set_80s") for unlabeled pieces.
  const family = typeof rec.set === "string" && rec.set ? rec.set : rec.id.match(/^(set_[a-z0-9]+)_/)?.[1] ?? null
  const siblings = React.useMemo(
    () => (family ? (MewData.data.furniture || []).filter((f) => f.id !== rec.id && (f.set === family || f.id.startsWith(family + "_"))).map((f) => f.id) : []),
    [family, rec.id],
  )

  return (
    <>
      <MewHero cat="furniture" rec={rec} media={art ? <MewHeroMedia src={art} alt={rec.name} /> : undefined} />
      <MewDesc>{rec.desc}</MewDesc>
      {(rec.special || rec.removed) && (
        <div className="mp-slips">
          {rec.special && <MewTag tone="good">{t("label.special")}</MewTag>}
          {rec.removed && <MewTag tone="bad">{t("label.removed")}</MewTag>}
        </div>
      )}
      {facts.length > 0 ? <MewPanel title={t("panel.sheet")}><MewFacts rows={facts} /></MewPanel> : <MewNote>{t("label.noData")}</MewNote>}
      {siblings.length > 0 && <MewPanel title={`${t("label.setFamily")}: ${mewHuman(family!)}`} count={siblings.length}><MewRefList ids={siblings} cat="furniture" onNav={onNav} cap={24} /></MewPanel>}
    </>
  )
}
