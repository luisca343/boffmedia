"use client"

import * as React from "react"
import { cn } from "@boffmedia/ui"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { mewPortraitSrc } from "../mew-art"
import { MewText } from "../MewAtoms"
import { MewField, MewStepper } from "../mew-kit"
import {
  mewChance, mewFixedChance, mewPct, mewRollKind, mewStatFlags,
  MEW_CHECK_STATS, MEW_NO_STAT_BASE, type MewChanceResult, type MewCheckStat, type MewOptionRoll,
} from "../mew-chance"
import { select } from "../mew-store"
import { mewHuman, type MewEventOption, type MewEventReward, type MewRec } from "../mew-util"
import { MewGlyph, MewHeading } from "../paper"
import { MEW_STATS, mewStatLong } from "../record-face"
import { MewEffectVal, MewRef, type NavFn } from "./MewRefs"
import { mewCounterShort, mewRewardLine, mewRewardShown } from "./views/event-reward"

type Tx = ReturnType<typeof useToolT>
type CatStats = Record<MewCheckStat, number> & { difficulty: number }
const DEFAULT: CatStats = { str: 5, dex: 5, con: 5, int: 5, spd: 5, cha: 5, lck: 5, difficulty: 0 }

export function MewEventList({ query, onQuery, zone, own, common, all, current, onPick }: {
  query: string
  onQuery: (q: string) => void
  zone: string
  own: MewRec[]
  common: MewRec[]
  all: MewRec[]
  current?: string
  onPick: (id: string) => void
}) {
  const t = useToolT(MEWGENICS_NS)
  const term = query.trim().toLowerCase()
  // Searching looks at every event in the game, not only this zone's.
  const hits = term ? all.filter((e) => `${e.name} ${e.id}`.toLowerCase().includes(term)) : []
  const groups: [string, MewRec[]][] = term ? [[`${hits.length} ${t("roster.results", { n: hits.length })}`, hits]] : [[zone, own], [t("run.anywhere"), common]]
  return (
    <div className="mp-evlist">
      <MewField value={query} onChange={onQuery} placeholder={t("run.findEvent")} clearLabel={t("roster.clearSearch")} />
      {!term && !own.length && <p className="mp-txt">{t("run.noOwnEvents")}</p>}
      <div className="mp-evscroll">
        {groups.filter(([, list]) => list.length).map(([title, list]) => (
          <div key={title}>
            <span className="mp-cap">{title}</span>
            {list.map((e) => (
              <button key={e.id} type="button" aria-current={e.id === current || undefined} className={cn("mp-evitem", e.id === current && "mp-on")} onClick={() => onPick(e.id)}>
                <span>{e.name}</span><span className="mp-n">{(e.options || []).length}</span>
              </button>
            ))}
          </div>
        ))}
        {term && !hits.length && <p className="mp-txt">{t("roster.emptyTitle")}</p>}
      </div>
    </div>
  )
}

interface Odds { roll: MewOptionRoll; chance: MewChanceResult; lowest: boolean; highest: boolean }

/** Classify an option and compute its odds, or null when it is not a roll. */
function optionOdds(stats: CatStats, o: MewEventOption): Odds | null {
  const hasTiers = !!(o.good?.entries.some((e) => e.tier) || o.bad?.entries.some((e) => e.tier))
  const roll = mewRollKind({ stat: o.stat, fixedChance: o.fixedChance, hasBad: !!o.bad, hasTiers })
  if (!roll) return null
  if (roll.kind === "stat" && roll.stat) {
    const { lowest, highest } = mewStatFlags(stats, roll.stat)
    return { roll, lowest, highest, chance: mewChance({ stat: stats[roll.stat], luck: stats.lck, difficulty: stats.difficulty, lowest, highest }) }
  }
  const base = roll.kind === "fixed" ? (o.fixedChance ?? MEW_NO_STAT_BASE) : MEW_NO_STAT_BASE
  return { roll, lowest: false, highest: false, chance: mewFixedChance(base, stats.lck) }
}

/** What one branch of a tier is worth: the header only carries the total. */
function tierPct({ roll, chance }: Odds, branch: "good" | "bad", tier: unknown): string {
  if (roll.kind === "tier") return mewPct(tier === "rare" ? chance.rare : 1 - chance.rare)
  if (branch === "good") return mewPct(tier === "rare" ? chance.goodRare : chance.goodCommon)
  return mewPct(tier === "rare" ? chance.badRare : chance.badCommon)
}

/** One event: its page, who attempts it, and every option with its odds. */
export function MewEvent({ rec, onNav }: { rec: MewRec; onNav: NavFn }) {
  const t = useToolT(MEWGENICS_NS)
  const [stats, setStats] = React.useState<CatStats>(DEFAULT)
  const portrait = rec.subject ? mewPortraitSrc(rec.subject) : null
  const intros = rec.introVariants?.length ? rec.introVariants : rec.prompt ? [{ prompt: rec.prompt, when: undefined }] : []
  const options = (rec.options || []).map((o) => ({ o, odds: optionOdds(stats, o) }))
  const rolls = options.some((x) => x.odds)
  const usesDifficulty = options.some((x) => x.odds?.roll.usesDifficulty)
  const dirty = MEW_CHECK_STATS.some((k) => stats[k] !== DEFAULT[k]) || stats.difficulty !== 0

  return (
    <>
      <article className="mp-paper mp-evpage">
        <div>
          <span className="mp-cap">{t("cat.events.singular")}</span>
          <h2>{rec.name}</h2>
          {intros.map((v, i) => (
            <p key={i} className="mp-q">
              {v.when && <span className="mp-cap">{t("event.intro.counter")} {v.when}</span>}
              <MewText>{v.prompt}</MewText>
            </p>
          ))}
        </div>
        {portrait && <Portrait src={portrait} />}
      </article>

      {rolls && (
        <section className="mp-box mp-sec">
          <MewHeading
            level={3}
            title={t("run.who")}
            action={dirty && <button type="button" className="mp-lnk" onClick={() => setStats(DEFAULT)}>{t("event.calc.reset")}</button>}
          />
          <p className="mp-txt">{t("run.setStats")}</p>
          <div className="mp-wstats">
            {MEW_STATS.map((k) => (
              <div key={k} className="mp-ws">
                <MewGlyph name={k} />
                <span className="mp-cap">{t(`stat.${k}`)}</span>
                <MewStepper value={stats[k]} onChange={(v) => setStats((s) => ({ ...s, [k]: v }))} label={mewStatLong(t, k)} />
              </div>
            ))}
          </div>
          {usesDifficulty && (
            <div className="mp-row">
              <span className="mp-cap">{t("event.calc.difficulty")}</span>
              <MewStepper value={stats.difficulty} onChange={(v) => setStats((s) => ({ ...s, difficulty: v }))} label={t("event.calc.difficulty")} />
              <span className="mp-txt mp-grow">{t("event.calc.difficultyNote")}</span>
            </div>
          )}
        </section>
      )}

      {options.map(({ o, odds }) => <Option key={o.id} o={o} odds={odds} onNav={onNav} />)}
    </>
  )
}

function Portrait({ src }: { src: string }) {
  const [failed, setFailed] = React.useState(false)
  return failed ? null : <img src={src} alt="" className="mp-evart" onError={() => setFailed(true)} />
}

function Option({ o, odds, onNav }: { o: MewEventOption; odds: Odds | null; onNav: NavFn }) {
  const t = useToolT(MEWGENICS_NS)
  const { roll, chance } = odds ?? {}
  const splits = !!odds && roll!.kind !== "tier"
  const cost = o.statMin != null && (o.stat === "coins" || o.stat === "quest") ? o.statMin : null
  const kind = !odds ? t("event.calc.noRoll")
    : roll!.kind === "stat" ? t("event.calc.checkOf", { stat: t(`stat.${roll!.stat}`) })
    : roll!.kind === "fixed" ? t("event.calc.fixed")
    : t("event.calc.luckOnly")
  const bar: [string, number][] = splits ? [["gr", chance!.goodRare], ["gc", chance!.goodCommon], ["bc", chance!.badCommon], ["br", chance!.badRare]] : []
  const names: Record<string, string> = { gr: "goodRare", gc: "goodCommon", bc: "badCommon", br: "badRare" }

  return (
    <section className="mp-opt">
      <div className="mp-spread">
        <h3>{o.label}</h3>
        <span className="mp-row">
          {cost != null && <span className="mp-bdg">{t("event.cost", { n: cost, what: mewHuman(o.stat || "") })}</span>}
          {roll?.kind === "stat" && roll.stat && <MewGlyph name={roll.stat} />}
          <span className="mp-cap">{kind}</span>
          {splits && <span className="mp-big">{mewPct(chance!.success)}</span>}
        </span>
      </div>
      {splits && (
        <div className="mp-pbar" role="img" aria-label={bar.map(([k, v]) => `${t(`event.outcome.${names[k]}`)} ${mewPct(v)}`).join(" · ")}>
          {bar.map(([k, v]) => <span key={k} className={`mp-b mp-${k}`} style={{ width: `${v * 100}%` }} />)}
        </div>
      )}
      {(odds?.lowest || odds?.highest) && <span className="mp-cap">{t(odds.lowest ? "event.calc.isLowest" : "event.calc.isHighest")}</span>}
      {o.reqs && (
        <div className="mp-fxs">
          <span className="mp-cap">{t("event.req.title")}</span>
          {Object.entries(o.reqs).map(([k, v]) => <span key={k} className="mp-fx">{requirement(k, v, t)}</span>)}
        </div>
      )}
      <div className="mp-outs">
        {(["good", "bad", "flat"] as const).flatMap((branch) => (o[branch]?.entries || []).map((e, i) => (
          <Outcome key={branch + i} entry={e} branch={branch} odds={odds} hasBad={!!o.bad} onNav={onNav} />
        )))}
      </div>
    </section>
  )
}

function Outcome({ entry, branch, odds, hasBad, onNav }: { entry: MewEventReward; branch: "good" | "bad" | "flat"; odds: Odds | null; hasBad: boolean; onNav: NavFn }) {
  const t = useToolT(MEWGENICS_NS)
  const effects = Object.entries(entry).filter(([k]) => mewRewardShown(k))
  if (!entry.prompt && !effects.length) return null
  const rare = entry.tier === "rare"
  const name = branch === "bad" ? t("label.failure") : hasBad ? t("label.success") : t("run.always")
  const pct = odds && branch !== "flat"
    ? entry.tier ? tierPct(odds, branch, entry.tier) : odds.roll.kind === "tier" ? "" : mewPct(branch === "good" ? odds.chance.success : 1 - odds.chance.success)
    : entry.weight != null ? `${t("event.tier.weight")} ${entry.weight}` : ""
  return (
    <div className={cn("mp-out", branch === "bad" ? "mp-bad" : "mp-good", rare && "mp-rare")}>
      <div className="mp-oh">
        <span>{name}{entry.tier ? ` · ${t(rare ? "event.tier.rare" : "event.tier.common")}` : ""}</span>
        <span>{pct}</span>
      </div>
      {entry.prompt && <p><MewText>{entry.prompt}</MewText></p>}
      {effects.length > 0 && <div className="mp-fxs">{effects.map(([k, v]) => <Effect key={k} k={k} v={v} onNav={onNav} />)}</div>}
    </div>
  )
}

/** One consequence as a slip; the ids it names are links to their sheets. */
function Effect({ k, v, onNav }: { k: string; v: unknown; onNav: NavFn }) {
  const t = useToolT(MEWGENICS_NS)
  const line = mewRewardLine(k, v)
  const isCounter = k === "increment_legacy_counter" || k === "decrement_legacy_counter"
  const text = line.key ? t(line.key, line.params) : String(line.params.label)
  // A structured value the sentence did not absorb (a status map, a nested
  // effect) must still render, or the slip ends on a dangling "…with".
  const raw = !line.consumed && !line.refs.length && !!v && typeof v === "object"
  return (
    <>
      <span className="mp-fx">
        {text}
        {isCounter && line.refs[0] ? ` ${mewCounterShort(line.refs[0])}` : null}
        {(raw || !line.key) && <MewEffectVal v={v} onNav={onNav} />}
      </span>
      {!isCounter && line.refs.slice(0, 4).map((id) => select.catOf(id)
        ? <MewRef key={id} id={id} onNav={onNav} />
        : <span key={id} className="mp-fx">{(MEW_STATS as readonly string[]).includes(id) ? t(`stat.${id}`) : mewHuman(id)}</span>)}
    </>
  )
}

/** Requirement keys the game gates an option behind, as plain prose. */
function requirement(k: string, v: unknown, t: Tx): string {
  const arr = Array.isArray(v) ? v : null
  if (k === "counter_maximum" && arr) return t("event.req.counterMax", { n: String(arr[1]) })
  if (k === "counter_minimum" && arr) return t("event.req.counterMin", { n: String(arr[1]) })
  if (k === "counter_range" && arr) return t("event.req.counterRange", { a: String(arr[1]), b: String(arr[2]) })
  if (k === "cat_has_item_slot_equipped") return t("event.req.slotEquipped", { slot: mewHuman(String(v)) })
  return mewHuman(k) + (v != null && typeof v !== "boolean" ? ": " + (arr ? arr.join(", ") : String(v)) : "")
}
