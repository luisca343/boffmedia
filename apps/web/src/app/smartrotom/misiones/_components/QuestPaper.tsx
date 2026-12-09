"use client"

import type { CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { NPC, PaperType, QuestData, SealState } from "../_types"
import type { IDialogue } from "@/types/misiones"
import { formatTimeLeft } from "../_utils/events"
import { distanceAndBearing, nearestLocation, worldKey, type PlayerPos } from "../_utils/geo"
import { missingFor } from "../_utils/missing"
import { spriteName } from "../_utils/items"
import { PAPER_CLASS, paperType } from "../_utils/paper"
import { giverLocations, questProgress, tiltFor } from "../_utils/quests"
import { SEAL_LABEL_KEY, SEAL_INK, normalizeStatus, sealOf } from "../_utils/status"
import { stationeryFor, stationeryVars } from "../_utils/stationery"
import { StationeryLayers } from "./QuestSheet"
import { Seal } from "./Seal"
import { ItemSprite } from "./ItemSprite"
import { NpcPortrait } from "./NpcPortrait"

/**
 * Which pin holds each seal's paper. Gold is kept for the one quest pinned to En ruta
 * (`tracked`), because the board's key says so; every other paper takes its state's pin.
 */
const PIN_CLASS: Record<SealState, string> = {
  active: "ms-pin-rojo",
  ready: "ms-pin-rojo",
  available: "ms-pin-rojo",
  completed: "ms-pin-azul",
  locked: "ms-pin-hierro",
  failed: "ms-pin-hierro",
}

/** Label ink where the state's own ink would sink into dark stock (design: Tablon.html; the unknown sheet's is its own). */
const LABEL_INK: Partial<Record<PaperType, string>> = { envelope: "#2A1A0A", medal: "#1E1A17", unknown: "#4E463A" }

/** The seal's diameter per paper, as the design draws it (Tablon.html). */
const SEAL_SIZE: Record<PaperType, number> = {
  letter: 26,
  checklist: 26,
  lab: 26,
  ledger: 26,
  pad: 26,
  ready: 26,
  strip: 26,
  envelope: 38,
  medal: 38,
  aged: 22,
  failed: 22,
  unknown: 24,
}

/** The papers with two pins (design: the strip, the medal case and the ledger hang from both corners). */
const TWO_PINS: ReadonlySet<PaperType> = new Set<PaperType>(["strip", "medal", "ledger"])

/** Tear-off tabs along a strip's foot; the third and the seventh are already torn away. */
export function PaperTabs({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("ms-tabs", className)}>
      {Array.from({ length: 8 }, (_, index) => (
        <span key={index} className={index === 2 || index === 6 ? "ms-tab-gone" : undefined} />
      ))}
    </span>
  )
}

/** The brass paper clip on a notebook sheet's corner. */
export function PaperClip() {
  return (
    <svg aria-hidden className="ms-clip" width="18" height="46" viewBox="0 0 18 46">
      <path d="M5 13v20a4 4 0 008 0V8a6 6 0 00-12 0v27" fill="none" stroke="#C9C2B2" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 13v20a4 4 0 008 0V8a6 6 0 00-12 0v27" fill="none" stroke="#5E584C" strokeWidth=".8" strokeLinecap="round" />
    </svg>
  )
}

/** The open event a quest belongs to, as a paper wears it: the name on the band, the closing time in the label. */
export interface PaperEvent {
  title: string
  closesAt: string | Date
}

/**
 * The purple band across the head of an event paper (design: Tablon .b-deli). A strip carries it in the
 * flow, where its «Repetible» band sits; every other paper takes it as an overlay on the head, and the body
 * makes room for it (`ms-evt-b`), so the paper type and its shape underneath do not change. Decorative:
 * the paper's accessible name already says the event.
 */
export function EventBand({ title, strip = false }: { title: string; strip?: boolean }) {
  return (
    <span aria-hidden className={cn("ms-lab", strip ? "ms-band" : "ms-evt-band")}>
      {title}
    </span>
  )
}

/**
 * «Evento · 2 d 4 h» (design: Sellos.html). The time is rounded to the minute and set in tabular figures on
 * a chip of its own, so a tick of the clock changes digits inside the chip and moves nothing around it.
 */
export function EventChip({ closesAt, now }: { closesAt: string | Date; now: number }) {
  const t = useTranslations("misiones.event")
  const time = formatTimeLeft(closesAt, now, { d: t("units.d"), h: t("units.h"), min: t("units.min") })
  return <span className="ms-evt-chip ms-lab">{t("label", { time })}</span>
}

/** The empty outline where the medal will go. */
function MedalSlot() {
  return (
    <svg aria-hidden width="40" height="40" viewBox="0 0 40 40" style={{ position: "absolute", left: 14, bottom: 16 }}>
      <path d="M13 3h14l10 10v14L27 37H13L3 27V13z" fill="rgba(255,255,255,.14)" stroke="#1E1A17" strokeWidth="1.6" strokeDasharray="3 3" />
    </svg>
  )
}

/** What the board knows about a quest beyond the quest itself: the giver's world, how far away, what a sealed one waits on. */
export interface PaperContext {
  /** The giver's world id (`minecraft:overworld`), nearest spot first. */
  world?: string
  /** Blocks to the giver, only when the player's position and dimension are known. */
  distance?: number
  /** What a sealed paper waits on first: a quest by name, or a level. */
  requires?: { kind: "quest"; name: string } | { kind: "level"; level: number }
}

/** Gathers a paper's context from the board's data; the board page calls it once per paper. */
export function paperContext(quest: QuestData, quests: QuestData[], dialogs: IDialogue[], player?: PlayerPos | null): PaperContext {
  const spots = giverLocations(dialogs, quest)
  const spot = (player && nearestLocation(player, spots)) || spots[0]
  const first = missingFor(quest, quests, dialogs).find((item) => item.kind === "quest" || item.kind === "level")
  return {
    world: spot?.world,
    distance: spot && player ? distanceAndBearing(player, spot)?.blocks : undefined,
    requires: first?.kind === "quest" ? { kind: "quest", name: first.name } : first?.kind === "level" ? { kind: "level", level: first.level } : undefined,
  }
}

/**
 * One quest, hung on the cork as the paper its data calls for (`paperType`), laid out the way the
 * design sets that paper. The outer button is what takes focus and carries the tilt and the shadow;
 * the inner body is what the paper shapes clip, so the focus ring is never cut off.
 */
export function QuestPaper({
  quest,
  giver,
  missing = 0,
  selected,
  tracked = false,
  variant,
  step,
  context,
  event,
  now = 0,
  onOpen,
}: {
  quest: QuestData
  giver?: NPC
  /** What a sealed quest still lacks (`missingFor(...).length`); shown only on sealed papers. */
  missing?: number
  selected?: boolean
  /** The quest pinned to En ruta: it takes the gold pin the board's key explains. */
  tracked?: boolean
  /** Forces a paper. Only the showcase uses it: nothing in a quest says «undiscovered». */
  variant?: PaperType
  /** «Paso n de total» on the undiscovered paper; the showcase supplies it. */
  step?: { index: number; total: number }
  context?: PaperContext
  /** The open event this quest belongs to: its band, and «Evento · time left» computed from `now`. */
  event?: PaperEvent
  /** The clock the time left is read from (`useOpenEvents().now`). */
  now?: number
  onOpen: () => void
}) {
  const t = useTranslations("misiones.questPaper")
  const tMain = useTranslations("misiones")
  const tWorlds = useTranslations("misiones.enRuta")
  const tEvent = useTranslations("misiones.event")

  const status = normalizeStatus(quest)
  const seal = sealOf(quest)
  const type = variant ?? paperType(quest)
  const stationery = type === "unknown" ? null : stationeryFor(quest)
  const progress = questProgress(quest)
  const rewards = quest.rewards ?? []
  const objectives = quest.objectives ?? []
  const sealName = type === "unknown" ? t("undiscovered") : tMain(SEAL_LABEL_KEY[seal])
  const pinnedNote = tracked ? `, ${t("pinned")}` : ""
  const sealed = type === "envelope" || type === "medal"
  const listed = type === "checklist" || type === "lab" || type === "ledger"
  const pin = tracked ? "ms-pin-oro" : PIN_CLASS[seal]
  const stamp = type === "aged" ? ("completed" as const) : type === "failed" ? ("failed" as const) : null
  const showProgress = progress.total > 0 && (type === "letter" || type === "pad" || type === "strip") && (status === "ACTIVE" || status === "AVAILABLE")
  const name = giver?.name
  const key = context?.world ? worldKey(context.world) : null
  const place = context?.world ? (key ? tWorlds(`worlds.${key}`) : context.world) : null
  // The unknown sheet is a folded step, not a quest: no event wears it.
  const marked = event && type !== "unknown" ? event : null
  // On a strip the band says «Repetible»; with an event it says the event, and repeatability moves inline like every other paper.
  const repeatable = quest.repeatable && (type !== "strip" || marked) ? ` · ${t("repeatableInline")}` : ""
  const label = (
    <span className="ms-lab" style={{ color: LABEL_INK[type] ?? SEAL_INK[seal] }}>
      {sealName}
      {repeatable}
    </span>
  )
  const sealMark = <Seal state={type === "unknown" ? "locked" : seal} size={SEAL_SIZE[type]} />
  const gold = "#26264F"
  const title = <h3 className="text-[20px] font-semibold leading-[1.1] text-ms-ink-1">{quest.name}</h3>
  const body = (quest.completeText && type === "ready" ? quest.completeText : quest.logText) || ""

  return (
    <button
      type="button"
      className={cn(PAPER_CLASS[type], selected && "ms-sel-oro")}
      style={{ "--r": `${tiltFor(quest.id).toFixed(2)}deg` } as CSSProperties}
      aria-label={`${quest.name} — ${sealName}${pinnedNote}${marked ? `, ${tEvent("aria", { event: marked.title })}` : ""}`}
      onClick={onOpen}
    >
      {type === "envelope" && context?.requires && (
        <span aria-hidden className={cn("ms-peek", marked && "ms-peek-ev")}>
          <span className="ms-lab mr-1.5 text-[#4E463A]">{t("requires")}</span>
          {context.requires.kind === "quest" ? `«${context.requires.name}»` : t("level", { level: context.requires.level })}
        </span>
      )}
      <span aria-hidden className={cn("ms-pin-c", pin)} />
      {TWO_PINS.has(type) && <span aria-hidden className={cn("ms-pin-2", pin)} />}
      {(type === "checklist" || type === "lab") && <PaperClip />}
      <span className={cn("ms-pp-b gap-[5px]", stationery && "ms-mb-b", marked && type !== "strip" && "ms-evt-b")} style={stationery ? stationeryVars(stationery) : undefined}>
        {marked && type !== "strip" && <EventBand title={marked.title} />}
        {type === "strip" && (marked ? <EventBand title={marked.title} strip /> : quest.repeatable && <span className="ms-band ms-lab">{t("repeatable")}</span>)}
        {stationery && <StationeryLayers row={stationery} />}

        {!stationery && type === "letter" && place && (
          <span className="ms-lab block border-b-[1.5px] border-solid border-[#24170C] pb-1.5">{place}</span>
        )}
        {!stationery && listed && name && (
          <span className="ms-lab flex justify-between gap-2 text-[#27446F]">
            <span className="min-w-0 truncate">{name}</span>
            <span className="flex-none">{t("number", { n: quest.id })}</span>
          </span>
        )}
        {type === "medal" && (place || name) && (
          <span className="ms-lab block truncate border-b-[1.5px] border-solid border-[#1E1A17] pb-[5px] text-[#1E1A17]">{place ?? name}</span>
        )}

        {type === "letter" && body && <span className="ms-typed line-clamp-2">{body}</span>}

        {type === "unknown" ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              {sealMark}
              {label}
            </span>
            {step && <span className="block text-[20px] font-semibold leading-[1.1] text-ms-ink-1">{t("step", { n: step.index, total: step.total })}</span>}
            <span className="text-[15px] leading-[1.2] text-[#54402A]">{t("unfolds")}</span>
          </>
        ) : stamp ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              {sealMark}
              <h3 className="text-[18px] font-semibold leading-[1.1]" style={{ color: stamp === "completed" ? "#3A2C1A" : undefined }}>
                {quest.name}
              </h3>
            </span>
            {(name || place || repeatable) && (
              <span className="block truncate text-[15px] leading-[1.2] text-[#54402A]">
                {[name, place].filter(Boolean).join(" · ")}
                {repeatable}
              </span>
            )}
            {marked && <EventChip closesAt={marked.closesAt} now={now} />}
          </>
        ) : (
          <>
            {sealed ? (
              <span className={type === "envelope" ? "pt-3" : "pt-0.5"}>{label}</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 pt-0.5">
                {sealMark}
                {label}
              </span>
            )}
            {title}
            {marked && <EventChip closesAt={marked.closesAt} now={now} />}
          </>
        )}

        {type === "ready" && body && (
          <span className="ms-hand-note line-clamp-1">{body}</span>
        )}
        {type === "pad" && body && (
          <span className="ms-hand-note line-clamp-2">
            {body}
            {name ? ` — ${name}` : ""}
          </span>
        )}

        {listed && objectives.length > 0 && (
          <span className="ms-ck flex flex-col gap-[5px] pt-[3px]">
            {objectives.map((objective, index) => {
              const done = objective.progress >= objective.total
              return (
                <span key={index} className="relative flex justify-between gap-2 text-[15px] leading-[1.25]">
                  <span data-ck={done ? "on" : "off"} aria-hidden className="ms-ck-m" />
                  <span className={done ? "line-through" : undefined}>{objective.name}</span>
                  <span>
                    {objective.progress}/{objective.total}
                  </span>
                </span>
              )
            })}
          </span>
        )}

        {showProgress && <span className="text-[15px] font-semibold text-ms-ink-2">{t("objectives", { done: progress.done, total: progress.total })}</span>}

        {(type === "strip" || type === "medal") && name && (
          <span className={cn("flex items-center gap-2 text-[15px] leading-[1.2]", type === "medal" ? "text-[#26221D]" : "text-[#54402A]")}>
            {giver?.skin ? <NpcPortrait skin={giver.skin} size={22} /> : null}
            <span className="min-w-0 truncate">{name}</span>
          </span>
        )}

        {rewards.length > 0 && (
          <span className="mt-auto flex items-center gap-1 pt-1" aria-hidden>
            {rewards.slice(0, 3).map((reward) => (
              <ItemSprite key={reward.item} name={spriteName(reward.item)} size={24} glyph="" />
            ))}
            {rewards.length > 3 && <span className="text-[15px] font-semibold text-ms-ink-3">+{rewards.length - 3}</span>}
          </span>
        )}

        {/* Signature and foot, the way the design closes each paper. */}
        {(listed || type === "ready" || type === "letter") && (name || (listed && context?.distance != null)) && (
          <span
            className={cn("flex items-end gap-2", listed && context?.distance != null ? "justify-between" : "justify-end", listed && "pt-0.5")}
          >
            {listed && context?.distance != null && <span className="flex-none whitespace-nowrap text-[15px] leading-[1.2] text-[#54402A]">{t("distance", { blocks: context.distance })}</span>}
            {name && (
              <span className="flex min-w-0 items-end gap-1.5">
                {giver?.skin ? <NpcPortrait skin={giver.skin} size={22} /> : null}
                {type === "letter" ? (
                  <span className="ms-typed min-w-0 truncate">{name}</span>
                ) : type === "ready" ? (
                  <span className="ms-hand-note min-w-0 truncate !text-[30px] border-b-[1.5px] border-solid px-1" style={{ borderColor: gold, transform: "rotate(-5deg)" }}>
                    {name}
                  </span>
                ) : (
                  <span className="ms-hand-note min-w-0 truncate !text-[25px]" style={{ transform: "rotate(-3deg)" }}>
                    {name}
                  </span>
                )}
              </span>
            )}
          </span>
        )}

        {stamp && (
          <span
            aria-hidden
            className="ms-estampa"
            style={
              {
                position: "relative",
                alignSelf: "flex-start",
                margin: "8px 0 4px 2px",
                color: stamp === "failed" ? "#1E1A17" : "#27446F",
                opacity: stamp === "failed" ? undefined : 1,
                "--r": stamp === "failed" ? "-8deg" : "-7deg",
              } as CSSProperties
            }
          >
            {tMain(stamp === "failed" ? "status.failed" : "status.completed")}
          </span>
        )}

        {sealed && status === "LOCKED" && missing > 0 && <span className="ms-slip">{t("missingCount", { count: missing })}</span>}
        {type === "medal" && (
          <>
            <MedalSlot />
            <span aria-hidden className="ms-twine" style={{ bottom: 44 }} />
            <span aria-hidden className="ms-twine" style={{ bottom: 36 }} />
          </>
        )}
        {type === "strip" && <PaperTabs />}
      </span>
      {sealed && (
        <span
          className="absolute z-[3] flex"
          style={type === "medal" ? { left: "50%", marginLeft: -19, bottom: 23 } : { left: "50%", marginLeft: -19, top: 38 }}
        >
          <Seal state={seal} size={SEAL_SIZE[type]} />
        </span>
      )}
    </button>
  )
}
