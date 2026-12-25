"use client"

import * as React from "react"
import { cn, Modal } from "@boffmedia/ui"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { MewIconButton, MewSeg } from "../mew-kit"
import { MewData, select } from "../mew-store"
import { mewMapArt, mewUiSrc } from "../mew-art"
import { mewHuman, type MewRec } from "../mew-util"
import { MewHeading, MewIconTile } from "../paper"
import { MewEvent, MewEventList } from "./MewEvent"
import type { MewCodexModel } from "./useMewCodex"

/** The game's own area painting for a zone. The names follow no single pattern
 *  (some are UI_Background_*, some <Area>UI), so they cannot be derived. */
const AREA_ART: Record<string, string> = {
  alley: "UI_Background", boneyard: "UI_Background_Graves", bunker: "UI_Background_Bunker", caves: "UI_Background_Caves",
  core: "UI_Background2", crater: "UI_Background_Crater", desert: "DesertUI", future: "UI_Future", iceage: "UI_Background_Iceage",
  junkyard: "UI_Background_Junkyard", jurassic: "UI_Background_Dino", lab: "LabUI", meatworld: "UI_Meat", moon: "MoonUI",
  sewers: "UI_Background_Sewers", theend: "UI_End", dimensionx: "UI_Rift", endoftime: "UI_Infinite", tutorial: "UI_tutoral",
}
const zoneArt = (z: MewRec): string | null => {
  // The map is filed under its Flash symbol ("Map_Graves"), not the zone id.
  const map = mewMapArt(typeof z.graphics === "string" ? z.graphics : z.id) ?? mewMapArt(z.id)
  return map?.graphic || (AREA_ART[z.id] ? mewUiSrc("backgrounds", AREA_ART[z.id]) : null)
}

const POOLS: [string, string][] = [["small", "label.poolSmall"], ["medium", "label.poolMedium"], ["large", "label.poolLarge"]]
const zoneFiles = (z: MewRec) => ((z.eventFiles as string[] | undefined) || []).filter((f) => f !== "common")

/** Adventure: where you are, then what can happen or what is waiting there. */
export function MewRun({ codex }: { codex: MewCodexModel }) {
  const t = useToolT(MEWGENICS_NS)
  const { cat, page, zone: zoneParam, go, open, sel, isFav } = codex
  const zones = React.useMemo(() => ((MewData.data.maps || []) as MewRec[]).slice().sort((a, b) => (a.act ?? 0) - (b.act ?? 0) || (a.chapter ?? 0) - (b.chapter ?? 0)), [])
  const events = React.useMemo(() => ((MewData.data.events || []) as MewRec[]).slice().sort((a, b) => a.name.localeCompare(b.name)), [])
  const [zoom, setZoom] = React.useState(false)
  const [q, setQ] = React.useState("")

  const eventsOf = React.useCallback((z: MewRec) => {
    const files = zoneFiles(z)
    return events.filter((e) => files.includes(String(e.source)))
  }, [events])
  const common = React.useMemo(() => {
    const files = new Set(((MewData.data.event_pools || []) as MewRec[]).filter((p) => p.id === "common").flatMap((p) => (p.files as string[]) || []))
    if (files.size) return events.filter((e) => files.has(String(e.source)))
    // Datasets published before the pools existed: whatever no zone claims.
    const owned = new Set(zones.flatMap(zoneFiles))
    return events.filter((e) => !owned.has(String(e.source)))
  }, [events, zones])

  const isEvents = cat === "events"
  const event = isEvents && page ? events.find((e) => e.id === page) ?? null : null
  const zone = zones.find((z) => z.id === (isEvents ? zoneParam : page))
    ?? (event ? zones.find((z) => eventsOf(z).includes(event)) : undefined)
    ?? zones.find((z) => z.id === "alley")
    ?? zones[0]
  if (!zone) return null

  const own = eventsOf(zone)
  // The first event of the zone is open from the start: an empty column says less.
  const current = event ?? own[0] ?? common[0] ?? null
  const acts = [...new Set(zones.map((z) => z.act ?? 0))].filter((a) => a > 0).sort((a, b) => a - b)
  const enemyCount = (z: MewRec) => POOLS.reduce((n, [k]) => n + (z.enemies?.[k]?.length || 0), 0)
  const art = zoneArt(zone)

  const enemies: [string, string[]][] = [
    [t("panel.bosses"), zone.bosses || []],
    [t("label.minibosses"), zone.minibosses || []],
    ...POOLS.map(([k, label]): [string, string[]] => [t(label), zone.enemies?.[k] || []]),
  ]
  const total = enemies.reduce((n, [, ids]) => n + ids.length, 0)
  const pickZone = (z: MewRec) => { setQ(""); go(isEvents ? { page: null, zone: z.id, sel: null } : { page: z.id, zone: null, sel: null }) }

  return (
    <>
      <div className="mp-acts">
        {acts.map((a) => (
          <div key={a} className="mp-act">
            <span className="mp-cap">{t("label.act")} {a}</span>
            <div className="mp-zones">
              {zones.filter((z) => z.act === a).map((z) => {
                const src = zoneArt(z)
                return (
                  <button key={z.id} type="button" aria-current={z.id === zone.id ? "location" : undefined} className={cn("mp-zone", z.id === zone.id && "mp-on")} onClick={() => pickZone(z)}>
                    {src ? <img src={src} alt="" loading="lazy" /> : <span className="mp-zone-blank" />}
                    <b>{z.name}</b>
                    <span>{t("run.zoneNote", { events: eventsOf(z).length, enemies: enemyCount(z) })}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <header className="mp-zhero">
        {art && <img src={art} alt="" />}
        <div>
          <span className="mp-cap">{t("label.mapBadge", { act: zone.act ?? "", chapter: zone.chapter ?? "" })}</span>
          <h2>{zone.name}</h2>
        </div>
        {art && <MewIconButton icon="fullscreen" label={t("label.viewFull")} className="mp-zhero-zoom" onClick={() => setZoom(true)} />}
      </header>

      <div className="mp-segs" role="group" aria-label={t("run.tabs")}>
        <MewSeg on={isEvents} count={own.length} onClick={() => go({ cat: "events", page: null, zone: zone.id, sel: null })}>{t("cat.events.label")}</MewSeg>
        <MewSeg on={!isEvents} count={total} onClick={() => go({ cat: "maps", page: zone.id, zone: null, sel: null })}>{t("run.enemies")}</MewSeg>
      </div>

      {isEvents ? (
        <div className="mp-evsplit">
          <MewEventList
            query={q}
            onQuery={setQ}
            zone={zone.name}
            own={own}
            common={common}
            all={events}
            current={current?.id}
            onPick={(id) => go({ page: id, zone: zone.id, sel: null })}
          />
          <div className="mp-main">{current && <MewEvent key={current.id} rec={current} onNav={open} />}</div>
        </div>
      ) : (
        enemies.filter(([, ids]) => ids.length).map(([title, ids]) => (
          <section key={title} className="mp-sec">
            <MewHeading level={3} title={title} note={ids.length} />
            <div className="mp-grid">
              {ids.map((id) => {
                // Boss ids are loose aliases ("radicalrat"), hence `char`.
                const rec = select.char(id)
                return rec
                  ? <MewIconTile key={id} cat="characters" rec={rec} active={sel?.id === rec.id} favorite={isFav("characters", rec)} onOpen={() => open("characters", rec.id)} />
                  : <span key={id} className="mp-zl mp-dead">{bossName(id)}</span>
              })}
            </div>
          </section>
        ))
      )}

      <Modal open={zoom && !!art} onClose={() => setZoom(false)} title={zone.name} size="lg" className="mew-skin mew-lightbox">
        <img src={art ?? undefined} alt={zone.name} className="mew-lightbox__art" />
      </Modal>
    </>
  )
}

/** Bosses with no character record still have a name in their cutscene. */
function bossName(id: string): string {
  const scenes = (MewData.data.boss_cutscenes || []) as unknown as { _id?: string; name_en?: string }[]
  return scenes.find((s) => s._id === id)?.name_en || mewHuman(id)
}
