"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../../i18n"
import { Icon } from "@boffmedia/ui"
import { MewPanel, MewNote } from "../../MewAtoms"
import { MewTag } from "../../mew-kit"
import { select } from "../../mew-store"
import { MEW_STATMOD, mewHuman, mewStatModLabel, mewSubItemName, type MewRec } from "../../mew-util"
import { mewCollarName, MEW_COLLAR } from "../../record-face"
import { MewEffects, MewRefList, type NavFn } from "../MewRefs"
import { MewAbilityInline } from "./inline"
import { MewDesc, MewFacts, MewHero, num, rows, type ViewProps } from "./scaffold"

const FLAGS: [string, string, "good" | "warn" | "bad" | undefined][] = [
  ["consumable", "label.consumable", "warn"], ["parasite", "label.parasite", "bad"], ["quest_item", "label.questItem", undefined],
  ["indestructible", "label.indestructible", undefined], ["divine_shield", "label.divineShield", "good"],
]

export function ItemView({ rec, onNav }: ViewProps) {
  const t = useToolT(MEWGENICS_NS)
  const mods = Object.keys(MEW_STATMOD)
    // Shield and durability have their own lines above.
    .filter((k) => rec[k] != null && k !== "shield" && k !== "durability")
    .map((k) => ({ label: mewStatModLabel(t, k), value: (num(rec, k)! > 0 ? "+" : "") + rec[k] }))
  const users = React.useMemo(() => select.charactersUsingItem(rec.id), [rec.id])
  const { pools = [], shops = [] } = select.itemSources2(rec.id)
  const flags = FLAGS.filter(([k]) => rec[k])
  const sets = Array.isArray(rec.set) ? rec.set : rec.set ? [rec.set] : []

  return (
    <>
      <MewHero cat="items" rec={rec} />
      <MewDesc>{rec.desc}</MewDesc>
      {flags.length > 0 && <div className="mp-slips">{flags.map(([k, label, tone]) => <MewTag key={k} tone={tone}>{t(label)}</MewTag>)}</div>}
      {(mods.length > 0 || rec.shield != null || rec.durability != null) && (
        <MewPanel title={t("panel.sheet")}>
          <MewFacts rows={rows([
            rec.shield != null && { label: t("label.shield"), value: rec.shield },
            rec.durability != null && { label: t("label.durability"), value: rec.durability },
            ...mods,
          ])} />
        </MewPanel>
      )}
      {rec.passives && Object.keys(rec.passives).length > 0 && <MewPanel title={t("panel.passivesGranted")}><MewEffects map={rec.passives} onNav={onNav} /></MewPanel>}
      {(rec.ability || rec.attack) && (
        <MewPanel title={t("panel.use")}>
          {rec.ability && <MewAbilityInline id={rec.ability} onNav={onNav} label={mewSubItemName(select.name(rec.ability), rec.name)} />}
          {rec.attack && <MewAbilityInline id={rec.attack} onNav={onNav} />}
        </MewPanel>
      )}
      {sets.map((s) => {
        const members = (select.set(s).members || []).map((m) => m.id).filter((id) => id !== rec.id)
        return (
          <MewPanel key={s} title={`${t("pop.setFlag")}: ${select.get("sets", s)?.name || mewHuman(s)}`}>
            <MewRefList ids={[s]} cat="sets" onNav={onNav} />
            <MewRefList ids={members} cat="items" onNav={onNav} />
          </MewPanel>
        )
      })}
      <MewPanel title={t("panel.whereToGet")} count={pools.length + shops.length || undefined}>
        {pools.length + shops.length > 0 ? (
          <div className="mp-src">
            {shops.map((s) => <Source key={s.id} label={s.name || mewHuman(s.id)} kind={t("source.shop")} ids={select.shopStock(s.id)} onNav={onNav} />)}
            {pools.map((p) => <Source key={p.id} label={poolName(t, p.id)} kind={t("source.pool")} ids={Array.isArray(p.items) ? (p.items as string[]) : []} onNav={onNav} />)}
          </div>
        ) : <MewNote>{t("source.none")}</MewNote>}
      </MewPanel>
      {users.length > 0 && <MewPanel title={t("panel.carriers")} count={users.length}><MewRefList ids={users.map((u) => u.id)} cat="characters" onNav={onNav} cap={12} /></MewPanel>}
      {Array.isArray(rec.global_tags) && rec.global_tags.length > 0 && <MewPanel title={t("panel.tags")}><div className="mp-slips">{rec.global_tags.map((x) => <MewTag key={x}>{mewHuman(x)}</MewTag>)}</div></MewPanel>}
    </>
  )
}

/** "fighter_2" is that class's loot at tier 2. `!autorarity` and friends are
 *  engine switches, not words, so they are dropped. */
function poolName(t: ReturnType<typeof useToolT>, id: string): string {
  const clean = String(id).split("_").filter((w) => !w.startsWith("!")).join("_")
  const m = /^([a-z]+)_(\d+)$/.exec(clean)
  const cls = m && Object.keys(MEW_COLLAR).find((c) => c.toLowerCase() === m[1])
  return cls ? t("source.classLoot", { name: mewCollarName(cls), tier: m[2] }) : mewHuman(clean || id)
}

/** Items a source shows when unfolded. */
const SOURCE_CAP = 24

/** One place to get it; unfolds to what else is in there. */
function Source({ label, kind, ids, onNav }: { label: string; kind: string; ids: string[]; onNav: NavFn }) {
  const [open, setOpen] = React.useState(false)
  const has = ids.some((id) => select.get("items", id) as MewRec | null)
  return (
    <>
      <button type="button" className="mp-src-row" aria-expanded={open} disabled={!has} onClick={() => setOpen((v) => !v)}>
        <span>{label}</span>
        <span className="mp-cap">{kind}{has && ` · ${ids.length}`}</span>
        {has && <Icon name={open ? "chevronUp" : "chevronDown"} size={14} aria-hidden />}
      </button>
      {open && <MewRefList ids={ids} cat="items" onNav={onNav} cap={SOURCE_CAP} />}
    </>
  )
}
