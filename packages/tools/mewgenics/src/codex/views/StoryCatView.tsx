"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { MewPanel } from "../../MewAtoms"
import { mewButtonClass } from "../../mew-kit"
import { MewCat, mewStoryCatAppearance } from "../../cat"
import { INITIAL_STATE, serializeState } from "../../builder/builder-state"
import { mewHuman } from "../../mew-util"
import { MewScreenLink } from "../../nav"
import { MewDesc, MewFacts, MewHero, rows, type ViewProps } from "./scaffold"

const PARTS = ["body", "head", "texture", "mouth", "tail"]

/**
 * Story cats carry no stats and almost never a description — what they DO have
 * is a complete appearance line, so the compositor is the entry's content
 * rather than a decoration. Every one of the 210 renders.
 */
export function StoryCatView({ rec }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const { parts, palette } = React.useMemo(() => mewStoryCatAppearance(rec as Record<string, unknown>), [rec])
  const hash = React.useMemo(() => serializeState({ ...INITIAL_STATE, parts, palette }), [parts, palette])

  return (
    <>
      <MewHero
        cat="story_cats"
        rec={rec}
        media={<div className="mp-plate"><MewCat parts={parts} palette={palette} pose={{ eyes: "open", mouth: "normal" }} size={240} background="transparent" tightFit bare /></div>}
      />
      <MewDesc>{rec.desc}</MewDesc>
      <MewPanel title={t("storyCat.appearance")}>
        <MewFacts
          rows={rows([
            { label: t("builder.palette"), value: `#${palette}` },
            ...PARTS.map((p) => typeof rec[p] === "number" && { label: t(`builder.parts.${p}`), value: `#${rec[p]}` }),
            typeof rec.voice === "string" && { label: t("storyCat.voice"), value: mewHuman(rec.voice) },
          ])}
        />
      </MewPanel>
      <MewScreenLink screen="builder" hash={hash} className={mewButtonClass("ink")}>{t("storyCat.openInBuilder")}</MewScreenLink>
    </>
  )
}
