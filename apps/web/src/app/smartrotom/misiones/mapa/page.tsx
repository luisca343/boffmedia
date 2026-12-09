"use client"

import { Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { Navigation } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { MapCanvas, type MapContext, type MapItem } from "../../_components/map/MapCanvas"
import type { MapLabels } from "../../_components/map/MapControls"
import { useReducedMotion } from "../../_hooks/useReducedMotion"
import { useRegions } from "../../_hooks/useRegions"
import { useMediaQuery } from "../../taxi/_hooks/useMediaQuery"
import { BoardLoading, BoardSlip } from "../_components/BoardStatus"
import { BoardSign } from "../_components/BoardSign"
import { Seal } from "../_components/Seal"
import { NpcPortrait } from "../_components/NpcPortrait"
import { usePlayerPosition } from "../_hooks/queries"
import { useBoard } from "../_hooks/useBoard"
import type { IDialogue, QuestData, SealState } from "../_types"
import { distanceAndBearing, nearestLocation, OVERWORLD, sameDimension, worldKey } from "../_utils/geo"
import {
  characterHref,
  characterKey,
  giverLocations,
  missionHref,
  resolveQuest,
  sortByStatus,
} from "../_utils/quests"
import { sealOf } from "../_utils/status"

/**
 * The map wears the parchment: the shared canvas paints itself with `--map-*`, so setting them
 * here turns Taxi's neon field into ink on paper without touching the component.
 */
const INK_THEME = {
  "--map-field": "transparent",
  "--map-glow": "radial-gradient(120% 90% at 50% 42%, rgba(255,250,232,.3), rgba(150,104,48,.16) 100%)",
  "--map-grid-major": "rgba(84,64,42,.2)",
  "--map-grid-minor": "rgba(84,64,42,.08)",
  "--map-region-fill": "rgba(120,96,64,.2)",
  "--map-region-line": "#54402A",
  "--map-chip-bg": "rgba(246,236,207,.94)",
  "--map-chip-line": "#54402A",
  "--map-chip-ink": "#24170C",
  "--map-chip-hover-bg": "rgba(255,252,240,.85)",
  "--map-chip-hover-ink": "#24170C",
  "--map-accent": "#A8201A",
  "--map-fab-bg": "linear-gradient(#24170C, #24170C)",
  "--map-fab-line": "#24170C",
  "--map-fab-ink": "#F4E8C8",
  "--map-fab-shadow": "0 2px 4px rgba(20,10,0,.35)",
  "--map-r-md": "2px",
  "--map-r-sm": "2px",
  "--map-r-fab": "2px",
  "--map-fs-north": "12px",
  "--map-fs-chip": "12px",
} as CSSProperties

const CARTOUCHE: CSSProperties = {
  background: "rgba(246,236,207,.94)",
  boxShadow:
    "inset 0 0 0 1px #54402A, inset 0 0 0 3px rgba(246,236,207,.94), inset 0 0 0 4px rgba(84,64,42,.55), 0 2px 4px rgba(20,10,0,.25)",
}

/** The double rule round the sheet, drawn over the map's edge. */
const FRAME_RULE =
  "inset 0 0 0 5px rgba(244,232,200,.85), inset 0 0 0 6px #54402A, inset 0 0 0 9px rgba(244,232,200,.85), inset 0 0 0 10px rgba(84,64,42,.5), inset 0 0 40px rgba(120,82,38,.3)"

/** Short screens (the game's small windows): the pin card docks as a column inside the frame. */
const SHORT = "(max-height: 560px)"

/** Which seal speaks for a place with several quests: what the player can act on first. */
const SEAL_PRIORITY: SealState[] = ["ready", "active", "available", "locked", "completed", "failed"]

/** One giver standing somewhere: where, who, and the quests they hand out there. */
interface GiverPin extends MapItem {
  key: string
  name: string
  skin: string
  world: string
  quests: QuestData[]
  seal: SealState
}

const pinId = (loc: { x: number; z: number; world: string; uuid: string; dialogId: number }) =>
  `${characterKey(loc)}@${loc.world}@${Math.round(loc.x)},${Math.round(loc.z)}`

/**
 * Every spot a quest giver stands at, from the dialogs' own NPC locations. A giver with no
 * quest in the data is not a pin: the map answers «dónde encarga» and nothing else.
 */
function buildPins(dialogs: IDialogue[], quests: QuestData[]): GiverPin[] {
  const byId = new Map<string, GiverPin>()
  for (const dialog of dialogs) {
    const handed = quests.filter((quest) => quest.dialogId === dialog.id)
    if (handed.length === 0) continue
    for (const loc of dialog.npcLocations ?? []) {
      const id = pinId(loc)
      const found = byId.get(id)
      if (found) {
        for (const quest of handed) if (!found.quests.some((q) => q.id === quest.id)) found.quests.push(quest)
        continue
      }
      byId.set(id, {
        id,
        key: characterKey(loc),
        name: loc.name,
        skin: loc.skin,
        x: loc.x,
        z: loc.z,
        world: loc.world,
        quests: [...handed],
        seal: "locked",
      })
    }
  }
  const pins = [...byId.values()]
  for (const pin of pins) {
    pin.quests = sortByStatus(pin.quests)
    const seals = pin.quests.map(sealOf)
    pin.seal = SEAL_PRIORITY.find((seal) => seals.includes(seal)) ?? "locked"
  }
  return pins
}

/** The pin `?npc=` / `?quest=` names; `"missing"` when the param is there and names nothing on the map. */
function targetPin(
  pins: GiverPin[],
  { npc, quest }: { npc: string | null; quest: string | null },
  quests: QuestData[],
  dialogs: IDialogue[],
  player: { x: number; z: number; dimension?: string } | null,
): GiverPin | "missing" | null {
  if (npc !== null) {
    const own = pins.filter((pin) => pin.key === npc)
    return own.find((pin) => player && sameDimension(player.dimension, pin.world)) ?? own[0] ?? "missing"
  }
  if (quest !== null) {
    const found = resolveQuest(quests, quest)
    if (!found) return "missing"
    const spots = giverLocations(dialogs, found)
    const spot = (player && nearestLocation(player, spots)) || spots[0]
    return (spot && pins.find((pin) => pin.id === pinId(spot))) || "missing"
  }
  return null
}

/** A giver's pin: the wax of what they offer on a stake, a count when they offer several. */
function PinButton({
  pin,
  x,
  y,
  selected,
  tracked,
  label,
  onSelect,
}: {
  pin: GiverPin
  x: number
  y: number
  selected: boolean
  tracked: boolean
  label: string
  onSelect: (pin: GiverPin) => void
}) {
  return (
    <button
      type="button"
      style={{ left: x, top: y }}
      // The map owns mousedown for panning; a pin must not start a drag.
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(pin)
      }}
      aria-label={label}
      aria-pressed={selected}
      data-pin-id={pin.id}
      className={cn(
        "absolute flex min-h-7 min-w-7 -translate-x-1/2 -translate-y-full flex-col items-center bg-transparent px-1 pt-1",
        selected ? "z-[15]" : tracked ? "z-[14]" : "z-[12] hover:z-[14]",
      )}
    >
      <span
        className="relative flex rounded-full"
        style={selected ? { outline: "3px solid #24170C", outlineOffset: 2 } : undefined}
      >
        <Seal state={pin.seal} size={tracked ? 36 : 30} />
        {pin.quests.length > 1 && (
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-1.5 flex h-[19px] min-w-[19px] items-center justify-center rounded-[10px] bg-[#24170C] px-1 font-ms-sign text-xs font-bold text-[#F4E8C8]"
          >
            {pin.quests.length}
          </span>
        )}
      </span>
      <span aria-hidden="true" className="h-[7px] w-0.5 bg-[#24170C]" />
    </button>
  )
}

/** A giver that has panned off the sheet, pinned to its edge and aimed at where they stand. */
function EdgeButton({
  x,
  y,
  angle,
  label,
  onSelect,
}: {
  x: number
  y: number
  angle: number
  label: string
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      style={{ left: x, top: y }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      title={label}
      aria-label={label}
      className="absolute z-[18] grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-solid border-[#F5D785] bg-[#24170C] text-[#F4E8C8]"
    >
      {/* The glyph points up by default, hence the +90°. */}
      <Navigation
        size={14}
        strokeWidth={2.5}
        aria-hidden="true"
        focusable="false"
        style={{ transform: `rotate(${(angle * 180) / Math.PI + 90}deg)` }}
      />
    </button>
  )
}

/** The player's spot, in game only: an ink disc ringed in gold with the word under it. Drawn under the pins. */
function YouMarker({ x, y, label, tag }: { x: number; y: number; label: string; tag: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="pointer-events-none absolute z-[11] -translate-x-1/2 -translate-y-1/2"
      style={{ left: x, top: y }}
    >
      <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true" focusable="false">
        <circle r="9" fill="#24170C" stroke="#F5D785" strokeWidth="2" />
        <path d="M0-5l4 9-4-2-4 2z" fill="#F5D785" />
      </svg>
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-full mt-px -translate-x-1/2 bg-[#24170C] px-1.5 font-ms-sign text-xs font-bold tracking-[.08em] text-[#F5D785]"
      >
        {tag}
      </span>
    </div>
  )
}

interface Box {
  l: number
  t: number
  r: number
  b: number
}

/** Where an element sits inside the frame, plus the frame's width: enough to keep clear of it and to centre beside it. */
interface Placed extends Box {
  frameW: number
}

/** Reports an element's box inside its offset parent, now and whenever either resizes. */
function useReportBox<T extends HTMLElement>(onBox: (box: Placed | null) => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const report = () => {
      const parent = el.offsetParent as HTMLElement | null
      onBox({
        l: el.offsetLeft,
        t: el.offsetTop,
        r: el.offsetLeft + el.offsetWidth,
        b: el.offsetTop + el.offsetHeight,
        frameW: parent?.clientWidth ?? el.offsetLeft + el.offsetWidth,
      })
    }
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    if (el.offsetParent) ro.observe(el.offsetParent)
    return () => {
      ro.disconnect()
      onBox(null)
    }
  }, [onBox])
  return ref
}

/** Space between the card and the map's right controls (zoom, recenter), which it leaves uncovered. */
const CARD_RIGHT = "right-[4.75rem]"
/** Gap kept between the camera's centre-of-view and the card's left edge. */
const CARD_GAP = 12

const hits = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))

/** The room a pin takes on screen, anchored at its foot: seal, count badge on the right, stake. */
const pinBox = (x: number, y: number, tracked: boolean): Box =>
  tracked ? { l: x - 24, t: y - 50, r: x + 30, b: y } : { l: x - 21, t: y - 44, r: x + 27, b: y }

const TAG_H = 18
const TAG_GAP = 3

/**
 * What the map draws under the pins and over the graticule: the name tag of each tracked giver
 * (up to three) and the player's marker. All are placed against the projected pin boxes so none
 * covers a pin: each tag takes the first of above / right / left that is clear of every pin, the
 * player's marker and the tags already placed (tracked givers win the spot over plain pins), and
 * the marker steps below a pin it would sit on.
 */
function MapLayer({
  ctx,
  player,
  trackedIds,
  youLabel,
  youTag,
  blocked,
}: {
  ctx: MapContext<GiverPin>
  player: { x: number; z: number } | null
  trackedIds: ReadonlySet<string>
  youLabel: string
  youTag: string
  /** Boxes the page draws over the map (cartouche, open card): a name tag must not hide under them. */
  blocked: Box[]
}) {
  const boxes = ctx.placed.map(({ item, x, y }) => ({ id: item.id, box: pinBox(x, y, trackedIds.has(item.id)) }))

  let you: { x: number; y: number } | null = null
  if (player) {
    const at = ctx.project(player.x, player.z)
    // Stepping down clears the stake the player stands on; if another pin is there too, step again or aside.
    const steps = [[0, 0], [0, 15], [0, 30], [-26, 15], [26, 15], [-26, 30], [26, 30], [0, 45]]
    let best = { dx: 0, dy: 0, cost: Infinity }
    for (const [dx, dy] of steps) {
      const disc: Box = { l: at.x + dx - 12, t: at.y + dy - 12, r: at.x + dx + 12, b: at.y + dy + 12 }
      const cost = boxes.reduce((sum, { box }) => sum + overlap(box, disc), 0)
      if (cost < best.cost) best = { dx, dy, cost }
      if (cost === 0) break
    }
    you = { x: at.x + best.dx, y: at.y + best.dy }
  }
  const youBox: Box | null = you ? { l: you.x - 18, t: you.y - 12, r: you.x + 18, b: you.y + 28 } : null

  // One tag per tracked giver. Each is placed in turn and then counts as taken for the next,
  // so three tags never land on one another either.
  const frame: Box = { l: 2, t: 2, r: ctx.width - 2, b: ctx.height - 2 }
  const inside = (o: Box) => o.l >= frame.l && o.t >= frame.t && o.r <= frame.r && o.b <= frame.b
  const placedTags: Box[] = []
  const tags: { id: string; name: string; left: number; top: number; transform: string }[] = []
  for (const tracked of ctx.placed.filter(({ item }) => trackedIds.has(item.id))) {
    const { x, y } = tracked
    const top = y - 50
    const w = Math.min(160, tracked.item.name.length * 10.5 + 14)
    const place = (left: number, tagTop: number, align: "centre" | "start" | "end") => ({
      left,
      top: tagTop,
      transform: align === "centre" ? "translateX(-50%)" : align === "end" ? "translateX(-100%)" : "none",
      box: {
        l: align === "centre" ? left - w / 2 : align === "end" ? left - w : left,
        t: tagTop,
        r: align === "centre" ? left + w / 2 : align === "end" ? left : left + w,
        b: tagTop + TAG_H,
      },
    })
    const above = top - TAG_GAP - TAG_H
    // In order of preference: over the pin, beside it, higher, then the corners and under the stake.
    // Three tags in a crowded cluster need the later ones, so the list is long on purpose.
    const options = [
      place(x, above, "centre"),
      place(x + 32, top + 4, "start"),
      place(x - 26, top + 4, "end"),
      place(x, top - 2 * (TAG_GAP + TAG_H), "centre"),
      place(x + 8, above, "start"),
      place(x - 8, above, "end"),
      place(x + 32, top - 14, "start"),
      place(x - 26, top - 14, "end"),
      place(x + 32, top + 4 + TAG_H + TAG_GAP, "start"),
      place(x - 26, top + 4 + TAG_H + TAG_GAP, "end"),
      place(x, y + 4, "centre"),
      place(x + 8, y + 4 + TAG_H + TAG_GAP, "start"),
      place(x - 8, y + 4 + TAG_H + TAG_GAP, "end"),
    ]
    const others = boxes.filter(({ id }) => id !== tracked.item.id).map(({ box }) => box)
    const cost = (o: Box) =>
      others.reduce((sum, b) => sum + overlap(o, b), 0) + (youBox ? overlap(o, youBox) : 0) +
      blocked.reduce((sum, b) => sum + overlap(o, b), 0) +
      placedTags.reduce((sum, b) => sum + overlap(o, b), 0) +
      (inside(o) ? 0 : 1e6)
    // The first spot with nothing under it; if the pins are too close for one, the spot that hides least.
    const pick = options.find((o) => cost(o.box) === 0) ?? options.reduce((best, o) => (cost(o.box) < cost(best.box) ? o : best))
    placedTags.push(pick.box)
    tags.push({ id: tracked.item.id, name: tracked.item.name, left: pick.left, top: pick.top, transform: pick.transform })
  }

  return (
    <>
      {you && <YouMarker x={you.x} y={you.y} label={youLabel} tag={youTag} />}
      {tags.map(({ id, name, ...at }) => (
        <span
          key={id}
          aria-hidden="true"
          data-tracked-tag={id}
          className="ms-lab pointer-events-none absolute z-[16] max-w-[10rem] truncate bg-[#24170C] px-1.5 py-px leading-4 text-[#F5D785]"
          style={at}
        >
          {name}
        </span>
      ))}
    </>
  )
}

/** The paper that opens on a pin: who stands there, where, and what they hand out. */
function PinCard({
  pin,
  distance,
  placeLine,
  onClose,
  onBox,
  focusSeq,
}: {
  pin: GiverPin
  distance: string | null
  placeLine: string
  onClose: () => void
  /** Bumped each time the player picks a pin: the card's heading takes focus so the keyboard lands on what opened. */
  focusSeq: number
  /** Reports where the card sits (null once it closes), so the camera can centre in the map left of it. */
  onBox: (box: Placed | null) => void
}) {
  const t = useTranslations("misiones.mapa.card")
  const ref = useReportBox<HTMLElement>(onBox)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  // A long quest list scrolls inside the card; its foot fades while there is more below, so the edge reads.
  const [more, setMore] = useState(false)
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    const sync = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4)
    sync()
    el.addEventListener("scroll", sync, { passive: true })
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => {
      el.removeEventListener("scroll", sync)
      ro.disconnect()
    }
  }, [pin.id])
  useEffect(() => {
    if (focusSeq > 0) headingRef.current?.focus({ preventScroll: true })
  }, [focusSeq])
  return (
    <section
      ref={ref}
      aria-label={pin.name}
      className={cn(
        // A column inside the frame at every size: its quests scroll within it, so a giver with many never fills the map.
        "ms-pp ms-papel-viejo !flex absolute top-3 z-[24] max-h-[calc(100%-1.5rem)] w-[22rem] max-w-[calc(100%-9rem)] flex-col",
        CARD_RIGHT,
        "[@media(max-height:560px)]:w-[16rem] [@media(max-width:720px)]:w-[16rem]",
      )}
    >
      <span aria-hidden="true" className="ms-clavo ms-pin-oro ms-pin-c" />
      <div
        ref={bodyRef}
        className={cn(
          "ms-pp-b ms-scroll min-h-0 gap-1.5 !overflow-y-auto px-4 py-3",
          more && "[mask-image:linear-gradient(to_bottom,#000_calc(100%-2rem),transparent)]",
        )}
      >
        <div className="flex items-start gap-2.5">
          {pin.skin ? <NpcPortrait skin={pin.skin} size={30} className="mt-0.5" /> : null}
          <div className="min-w-0 flex-1">
            <h2 ref={headingRef} tabIndex={-1} className="text-[20px] font-semibold leading-[1.1] text-ms-tinta outline-none">
              {pin.name}
            </h2>
            <Link
              href={characterHref(pin.key)}
              className="inline-flex min-h-7 items-center text-[15px] font-semibold text-ms-tinta underline decoration-ms-cordel-oscuro underline-offset-[3px]"
            >
              {t("seeCharacter", { name: pin.name })}
            </Link>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="grid h-7 w-7 flex-none place-items-center border border-solid border-ms-cordel-oscuro bg-transparent font-ms-sign text-lg leading-none text-ms-tinta"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <p className="ms-typed !text-[14px] text-ms-tinta-suave">
          {placeLine}
          {distance ? <> · {distance}</> : null}
        </p>

        <h3 className="ms-eti !text-ms-tinta-suave">{t("quests")}</h3>
        <ul className="flex flex-col">
          {pin.quests.map((quest) => (
            <li key={quest.id} className="flex items-center gap-2 py-0.5">
              <Seal state={sealOf(quest)} size={22} />
              <Link
                href={missionHref(quest.id)}
                className="inline-flex min-h-7 items-center text-[16px] font-semibold leading-[1.15] text-ms-tinta underline decoration-ms-cordel-oscuro underline-offset-[3px]"
              >
                {quest.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** The cartouche inside the map: the world's name (or a switch between worlds) and what each mark means. */
function Legend({
  worlds,
  world,
  worldName,
  onWorld,
  seals,
  trackedCount,
  hasCounts,
  inGame,
  cardOpen,
  onBox,
}: {
  worlds: string[]
  world: string
  worldName: (world: string) => string
  onWorld: (world: string) => void
  seals: SealState[]
  /** How many pins on this map are tracked: the key names the tag and says one or many. */
  trackedCount: number
  /** Whether any pin shows a count badge. */
  hasCounts: boolean
  inGame: boolean
  /** Reports where the cartouche sits, so the first view can start below it and name tags keep clear of it. */
  onBox: (box: Placed | null) => void
  /** An open card takes a column on the right: the cartouche narrows, and on a short screen drops the marks. */
  cardOpen: boolean
}) {
  const t = useTranslations("misiones.mapa")
  const ref = useReportBox<HTMLDivElement>(onBox)
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t("legendLabel")}
      data-card={cardOpen ? "open" : "closed"}
      style={CARTOUCHE}
      className="absolute left-[4.5rem] top-4 z-[23] flex w-max max-w-[calc(100%-8.5rem)] flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-ms-tinta [@media(max-height:560px)]:top-3 [@media(max-height:560px)]:gap-y-0 [@media(max-height:560px)]:py-1 data-[card=open]:max-w-[calc(100%-32.25rem)] data-[card=open]:[@media(max-height:560px)]:max-w-[calc(100%-26.25rem)] data-[card=open]:[@media(max-width:720px)]:max-w-[calc(100%-26.25rem)]"
    >
      {worlds.length > 1 ? (
        <div role="group" aria-label={t("worldLabel")} className="flex flex-wrap gap-1">
          {worlds.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === world}
              onClick={() => onWorld(id)}
              className={cn(
                "ms-lab min-h-7 border border-solid px-2 [@media(max-height:560px)]:min-h-6",
                id === world
                  ? "border-[#24170C] bg-[#24170C] text-[#F4E8C8]"
                  : "border-ms-cordel-oscuro bg-transparent text-ms-tinta",
              )}
            >
              {worldName(id)}
            </button>
          ))}
        </div>
      ) : (
        <p className="ms-lab">{worldName(world)}</p>
      )}
      <ul
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-0 text-[14px] leading-[1.2] [@media(max-height:560px)]:text-[13px]",
          cardOpen && "[@media(max-height:560px)]:hidden",
        )}
      >
        {seals.map((seal) => (
          <li key={seal}>
            {/* The seal's own name and ink, as on every paper: a ready seal reads «Objetivos cumplidos», never «Vigente». */}
            <Seal state={seal} size={20} label />
          </li>
        ))}
        {hasCounts && (
          <li className="flex items-center gap-1">
            <span
              aria-hidden="true"
              className="flex h-[19px] min-w-[19px] items-center justify-center rounded-[10px] bg-[#24170C] px-1 font-ms-sign text-xs font-bold text-[#F4E8C8]"
            >
              2
            </span>
            <span>{t("countLegend")}</span>
          </li>
        )}
        {trackedCount > 0 && (
          <li className="flex items-center gap-1">
            <span aria-hidden="true" className="ms-lab bg-[#24170C] px-1.5 py-px leading-4 text-[#F5D785]">
              {t("trackedTag")}
            </span>
            <span>{t("trackedLegend", { count: trackedCount })}</span>
          </li>
        )}
        {inGame && (
          <li className="flex items-center gap-1">
            <svg width="16" height="16" viewBox="-11 -11 22 22" aria-hidden="true" focusable="false">
              <circle r="9" fill="#24170C" stroke="#F5D785" strokeWidth="2" />
            </svg>
            <span>{t("youLegend")}</span>
          </li>
        )}
      </ul>
    </div>
  )
}

/** The map once the board has been read (or has failed: the landmass still draws). */
function MapaView() {
  const t = useTranslations("misiones.mapa")
  const tStates = useTranslations("misiones.states")
  const tWorlds = useTranslations("misiones.enRuta")
  const format = useFormatter()
  const params = useSearchParams()
  const { quests, dialogs, trackedQuests, isLoading, error, source, staleRead, readAt, refetch } = useBoard()
  const { position } = usePlayerPosition()
  const regionsQuery = useRegions()
  const reduceMotion = useReducedMotion()

  const inGame = isMinecraft()
  const player = inGame ? position : null

  const pins = useMemo(() => buildPins(dialogs, quests), [dialogs, quests])
  const worlds = useMemo(() => {
    const ids = [...new Set(pins.map((pin) => pin.world))]
    // The overworld first: it is where the regions are, and where most givers stand.
    return ids.sort((a, b) => Number(b === OVERWORLD) - Number(a === OVERWORLD))
  }, [pins])

  const wanted = useMemo(
    () => ({ npc: params.get("npc"), quest: params.get("quest") }),
    [params],
  )
  const target = useMemo(
    () => targetPin(pins, wanted, quests, dialogs, player),
    [pins, wanted, quests, dialogs, player],
  )
  const missing = target === "missing"
  const targetId = target && target !== "missing" ? target.id : null

  const [selectedId, setSelectedId] = useState<string | null>(targetId)
  const [pickedWorld, setPickedWorld] = useState<string | null>(null)
  const [focusSeq, setFocusSeq] = useState(0)
  const [legendBox, setLegendBox] = useState<Placed | null>(null)
  const [cardBox, setCardBox] = useState<Placed | null>(null)
  const frameRef = useRef<HTMLElement>(null)
  const short = useMediaQuery(SHORT)
  // A new ?npc / ?quest is a new question: it selects its pin and brings its world up.
  useEffect(() => {
    setSelectedId(targetId)
    setPickedWorld(null)
  }, [targetId])

  const playerWorld = player ? (player.dimension ?? OVERWORLD) : null
  const targetWorld = target && target !== "missing" ? target.world : null
  const fallbackWorld = worlds.includes(OVERWORLD) ? OVERWORLD : (worlds[0] ?? OVERWORLD)
  const world =
    pickedWorld ??
    targetWorld ??
    (playerWorld && worlds.includes(playerWorld) ? playerWorld : null) ??
    fallbackWorld

  const worldName = (id: string) => {
    const key = worldKey(id)
    return key ? tWorlds(`worlds.${key}`) : id
  }

  const shown = useMemo(() => pins.filter((pin) => pin.world === world), [pins, world])
  const selected = shown.find((pin) => pin.id === selectedId) ?? null
  // Each tracked quest's giver, at the spot the player is nearest; two quests on one giver share a pin.
  const trackedIds = useMemo(() => {
    const ids = new Set<string>()
    for (const quest of trackedQuests) {
      const spots = giverLocations(dialogs, quest)
      const spot = (player && nearestLocation(player, spots)) || spots[0]
      const found = spot ? pins.find((pin) => pin.id === pinId(spot)) : undefined
      if (found) ids.add(found.id)
    }
    return ids
  }, [trackedQuests, dialogs, pins, player])

  // WorldGuard regions describe the overworld; any other world is plain parchment with its name on the cartouche (OQ-03).
  const regions = world === OVERWORLD ? (regionsQuery.data ?? []) : []

  const youHere = Boolean(player && sameDimension(player.dimension, world))
  const home = useMemo(() => {
    if (player && youHere) return { x: Math.round(player.x), z: Math.round(player.z) }
    if (shown.length === 0) return { x: 0, z: 0 }
    return {
      x: Math.round(shown.reduce((sum, pin) => sum + pin.x, 0) / shown.length),
      z: Math.round(shown.reduce((sum, pin) => sum + pin.z, 0) / shown.length),
    }
  }, [player, youHere, shown])

  const choose = (id: string) => {
    setSelectedId(id)
    setFocusSeq((n) => n + 1)
  }
  // Closing the card hands the keyboard back to the pin it was opened from.
  const closeCard = () => {
    const id = selectedId
    setSelectedId(null)
    if (id) {
      requestAnimationFrame(() =>
        frameRef.current?.querySelector<HTMLElement>(`[data-pin-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }),
      )
    }
  }

  // First view: everything the sheet is about, with room round it.
  const fit = useMemo(() => {
    const points: { x: number; z: number }[] = shown.map((pin) => ({ x: pin.x, z: pin.z }))
    if (player && youHere) points.push({ x: player.x, z: player.z })
    for (const region of regions) {
      for (const point of region.points ?? []) points.push({ x: point.x, z: point.z })
    }
    // Zoom at which no two pins share ground: pins are about 48 x 44 px, so a pair clears once it
    // is that far apart on either axis. The fit goes this far in if the room allows it.
    let clearScale = 0
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        const dx = Math.abs(shown[i].x - shown[j].x)
        const dz = Math.abs(shown[i].z - shown[j].z)
        const need = Math.min(dx > 0 ? 52 / dx : Infinity, dz > 0 ? 46 / dz : Infinity)
        if (need !== Infinity) clearScale = Math.max(clearScale, need)
      }
    }
    // On a short screen the cartouche's marks may wrap to a second row: the first view starts under
    // one row of it and leaves the rest of the room to the map.
    const top = Math.max(90, (legendBox?.b ?? 0) + 24)
    return { points, pad: 90, top: short ? Math.min(top, 72) : top, clearScale }
  }, [shown, player, youHere, regions, legendBox, short])

  const labels: MapLabels = {
    north: t("controls.north"),
    zoomIn: t("controls.zoomIn"),
    zoomOut: t("controls.zoomOut"),
    recenter: t("controls.recenter"),
    scale: (blocks) => t("controls.scale", { blocks }),
  }

  const seals = SEAL_PRIORITY.filter((seal) => shown.some((pin) => pin.seal === seal))
  const heading = selected && player ? distanceAndBearing(player, selected) : null

  const hasSlip = Boolean(error) || staleRead || missing || (pins.length === 0 && !isLoading)

  return (
    <div className="flex min-h-full flex-col gap-3 [@media(max-height:560px)]:gap-2">
      <BoardSign title={t("title")} />

      {error ? (
        <BoardSlip
          role="alert"
          action={
            source === "game" || source === "api"
              ? { label: tStates("retry"), onClick: () => void refetch() }
              : source === "signedOut"
                ? { label: tStates("signIn"), href: `/entrar?redirect=${encodeURIComponent("/smartrotom/misiones/mapa")}` }
                : undefined
          }
        >
          {error}
        </BoardSlip>
      ) : staleRead ? (
        <BoardSlip action={{ label: tStates("retry"), onClick: () => void refetch() }}>
          {tStates("stale", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
        </BoardSlip>
      ) : missing ? (
        <BoardSlip>{t("notFound")}</BoardSlip>
      ) : pins.length === 0 && !isLoading ? (
        <BoardSlip>{t("empty")}</BoardSlip>
      ) : null}

      <section
        ref={frameRef}
        aria-label={t("mapLabel")}
        style={INK_THEME}
        onKeyDown={(e) => {
          if (e.key === "Escape" && selected) closeCard()
        }}
        // The frame takes what is left under the sign: the viewport minus the nav, divided back by the
        // zoom this screen may carry (--ms-zoom, see the ms plugin), minus the sign, the padding and, when
        // one is showing, the slip.
        className={cn(
          "ms-paper relative min-h-[14rem] flex-none overflow-hidden",
          hasSlip
            ? "h-[calc((100dvh_-_var(--sr-nav-h,3rem))/var(--ms-zoom,1)_-_9.5rem)]"
            : "h-[calc((100dvh_-_var(--sr-nav-h,3rem))/var(--ms-zoom,1)_-_7.5rem)]",
        )}
      >
        <MapCanvas
          // A new world or the player's first fix is a new first view.
          key={`${world}:${youHere ? "here" : "away"}`}
          items={shown}
          regions={regions}
          home={home}
          selected={selected}
          framing="centre"
          // The selected pin is centred in the map left of the card, not under it; the corner controls stay put.
          rightInset={cardBox ? Math.max(0, cardBox.frameW - cardBox.l + CARD_GAP) : 0}
          floatChips={false}
          reduceMotion={reduceMotion}
          recenterSignal={0}
          labels={labels}
          fit={fit}
          renderLayer={(ctx) => (
            <MapLayer
              ctx={ctx}
              player={youHere ? player : null}
              trackedIds={trackedIds}
              youLabel={t("youLegend")}
              youTag={t("you")}
              blocked={[legendBox, cardBox].filter((b): b is Placed => b !== null)}
            />
          )}
          renderPin={({ item, x, y, selected: on }) => {
            const isTracked = trackedIds.has(item.id)
            return (
              <PinButton
                pin={item}
                x={x}
                y={y}
                selected={on}
                tracked={isTracked}
                label={t(isTracked ? "pinTracked" : "pin", { name: item.name, count: item.quests.length })}
                onSelect={(pin) => choose(pin.id)}
              />
            )
          }}
          renderOffscreen={({ item, x, y, angle }) => (
            <EdgeButton x={x} y={y} angle={angle} label={t("goTo", { name: item.name })} onSelect={() => choose(item.id)} />
          )}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[19]"
          style={{ boxShadow: FRAME_RULE }}
        />

        <Legend
          worlds={worlds.length > 0 ? worlds : [world]}
          world={world}
          worldName={worldName}
          onWorld={(id) => {
            setPickedWorld(id)
            setSelectedId(null)
          }}
          seals={seals}
          trackedCount={shown.filter((pin) => trackedIds.has(pin.id)).length}
          hasCounts={shown.some((pin) => pin.quests.length > 1)}
          inGame={youHere}
          cardOpen={selected !== null}
          onBox={setLegendBox}
        />

        {selected && (
          <PinCard
            pin={selected}
            distance={
              heading
                ? t("card.away", { blocks: heading.blocks, dir: tWorlds(`dirs.${heading.dir}`).toLowerCase() })
                : null
            }
            placeLine={t("card.place", {
              world: worldName(selected.world),
              x: Math.round(selected.x),
              z: Math.round(selected.z),
            })}
            onClose={closeCard}
            onBox={setCardBox}
            focusSeq={focusSeq}
          />
        )}
      </section>
    </div>
  )
}

export default function MapaDelReinoPage() {
  const t = useTranslations("misiones.mapa")
  const { isLoading } = useBoard()

  // The map needs the board's read before it can place a pin; useSearchParams needs a boundary.
  if (isLoading) return <BoardLoading>{t("loading")}</BoardLoading>
  return (
    <Suspense fallback={<BoardLoading>{t("loading")}</BoardLoading>}>
      <MapaView />
    </Suspense>
  )
}
