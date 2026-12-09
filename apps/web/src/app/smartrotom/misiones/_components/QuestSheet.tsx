"use client"

import { useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { useBoard } from "../_hooks/useBoard"
import { usePlayerPosition } from "../_hooks/queries"
import { useWaypoint } from "../_hooks/useWaypoint"
import type { IDialogue, Missing, QuestData } from "../_types"
import { nearestLocation, type PlayerPos } from "../_utils/geo"
import { itemLabel, objectiveSprite, spriteName } from "../_utils/items"
import { missingFor } from "../_utils/missing"
import { chainFor, characterHref, characterKey, giverLocations, handNote, mapHref, missionHref, npcForQuest } from "../_utils/quests"
import { completionCopy, isReady, normalizeStatus, sealOf } from "../_utils/status"
import { stationeryFor, stationeryVars, type Stationery } from "../_utils/stationery"
import { Seal } from "./Seal"
import { ItemSprite } from "./ItemSprite"
import { NpcPortrait } from "./NpcPortrait"

/**
 * The giver's page, by id: the spot the Rumbo plaque points at (the nearest to the
 * player), else the first one the quest's dialog places them at. Null when nobody is placed.
 */
export function giverHref(dialogs: IDialogue[], quest: Pick<QuestData, "dialogId">, player?: PlayerPos | null): string | null {
  const spots = giverLocations(dialogs, quest)
  const spot = (player && nearestLocation(player, spots)) || spots[0]
  return spot ? characterHref(characterKey(spot)) : null
}

const GIVER_LINK = "inline-flex min-h-6 items-center text-inherit underline decoration-ms-gold-3 underline-offset-[3px]"

/** The giver's marker for «Marcar en el minimapa»; rendered only in game with a known location. */
function WaypointControl({ quest }: { quest: QuestData }) {
  const t = useTranslations("misiones.waypoint")
  const { dialogs } = useBoard()
  const { position } = usePlayerPosition()
  const { state, mark } = useWaypoint()

  const locations = giverLocations(dialogs, quest)
  const target = (position && nearestLocation(position, locations)) ?? locations[0] ?? null
  if (!target) return null

  const feedback = state === "marked" ? t("marked") : state === "exists" ? t("exists") : state === "failed" ? t("failed") : ""

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button"
        disabled={state === "pending"}
        onClick={() => mark({ name: target.name, x: target.x, y: target.y, z: target.z, world: target.world })}
        className="ms-btn ms-btn-line"
      >
        {t("mark")}
      </button>
      <p role="status" className="min-h-[1.25rem] text-[15px] text-ms-ink-3">
        {feedback}
      </p>
    </div>
  )
}

/** The chain around a quest as typed lines: a seal and a title that opens its page; the current one is marked. */
function ChainLines({ quest, quests }: { quest: QuestData; quests: QuestData[] }) {
  const t = useTranslations("misiones.questChain")
  const chain = chainFor(quest, quests)
  if (chain.length < 2) return null

  return (
    <section className="flex flex-col gap-2">
      <h3 className="ms-eti">{t("title")}</h3>
      <ol className="flex flex-col gap-1">
        {chain.map(({ quest: step, rel }) => (
          <li key={step.id} className="flex min-h-7 items-center gap-2.5 text-[16px]">
            <Seal state={sealOf(step)} size={22} />
            {rel === "self" ? (
              <span aria-current="step" className="flex flex-wrap items-baseline gap-x-2 font-semibold text-ms-ink-1">
                {step.name}
                <span className="ms-eti">{t("current")}</span>
              </span>
            ) : (
              <Link
                href={missionHref(step.id)}
                className="inline-flex min-h-7 items-center text-ms-ink-1 underline decoration-ms-gold-3 underline-offset-[3px]"
              >
                {step.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function MissingLine({ item }: { item: Missing }) {
  const t = useTranslations("misiones.missing")
  const { dialogs } = useBoard()

  switch (item.kind) {
    case "quest":
      return (
        <Link
          href={missionHref(item.id)}
          className="inline-flex min-h-7 items-center underline decoration-ms-gold-3 underline-offset-[3px]"
        >
          {t("quest", { name: item.name })}
        </Link>
      )
    case "dialog": {
      if (!item.npcName) return <span>{t("dialogUnknown")}</span>
      const spot = dialogs.find((d) => d.id === item.dialogId)?.npcLocations?.[0]
      return spot ? (
        <Link href={characterHref(characterKey(spot))} className={GIVER_LINK}>
          {t("dialog", { name: item.npcName })}
        </Link>
      ) : (
        <span>{t("dialog", { name: item.npcName })}</span>
      )
    }
    case "level":
      return <span>{t("level", { level: item.level })}</span>
    case "time":
      return <span>{t("time", { raw: item.raw })}</span>
    case "faction":
      return <span>{t("faction", { raw: item.raw })}</span>
    case "scoreboard":
      return <span>{t("scoreboard", { raw: item.raw })}</span>
  }
}

/**
 * The giver's letterhead: one typeset line across the head of the paper with a double rule under
 * it, in the giver's ink (D7). Decorative text for the eye, so the paper's own label still names
 * the quest; the colours come from the row's custom properties on an ancestor.
 */
export function Letterhead({ row }: { row: Stationery }) {
  const t = useTranslations("misiones.stationery")
  return (
    <span className="ms-mb">
      <span className="ms-mb-x">{t(`${row.letterhead}.letterhead`)}</span>
    </span>
  )
}

/**
 * Everything the giver's stationery adds to a paper card, in paint order: the tinted stock, the
 * wax (placed by the paper type's own CSS; the checklist and the strip show the seal on their
 * margin rule and perforation instead) and the letterhead. Goes first inside `.ms-pp-b.ms-mb-b`.
 */
export function StationeryLayers({ row }: { row: Stationery }) {
  return (
    <>
      <span aria-hidden className="ms-mb-t" />
      <span aria-hidden className="ms-mb-w" />
      <Letterhead row={row} />
    </>
  )
}

/**
 * The encargo laid out as a sheet: header, objectives, giver's note, rewards,
 * what is missing, and the chain around it. QuestLetter wraps it in a dialog and
 * the misión page hangs it large; neither adds content of its own.
 */
export function QuestSheet({
  quest,
  titleAs: Title,
  actions,
  onTracked,
}: {
  quest: QuestData
  /** The heading element for the quest's name; omit when the page's own sign already says it. */
  titleAs?: "h1" | "h2"
  /** Sits at the header's right edge (the letter's close button). */
  actions?: ReactNode
  /** Runs after «Clavar», for the host to keep focus where it belongs. */
  onTracked?: () => void
}) {
  const t = useTranslations("misiones")
  const tLetter = useTranslations("misiones.questLetter")
  const tMap = useTranslations("misiones.mapa")
  const { quests, npcs, dialogs, track, untrack, isTracked } = useBoard()

  const npc = npcForQuest(npcs, quest)
  const giver = npc?.name ?? ""
  const stationery = stationeryFor(quest)
  const { position } = usePlayerPosition()
  const giverPage = giverHref(dialogs, quest, position)
  const note = handNote(dialogs, quest)
  const missing = missingFor(quest, quests, dialogs)
  const level = quest.requirements?.requiredLevel ?? 0
  const objectives = quest.objectives ?? []
  const rewards = quest.rewards ?? []
  const status = normalizeStatus(quest)
  const active = status === "ACTIVE"
  const ready = isReady(quest)
  const inGame = isMinecraft()

  // The pin control swaps with its status line: where focus lands afterwards is decided here,
  // so a keyboard player never loses their place when the control they used goes away.
  const tracked = isTracked(quest)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const pinRef = useRef<HTMLButtonElement>(null)
  const landOn = useRef<"status" | "pin" | null>(null)
  useEffect(() => {
    const target = landOn.current === "status" ? statusRef.current : landOn.current === "pin" ? pinRef.current : null
    landOn.current = null
    target?.focus()
  }, [tracked])

  const completion = completionCopy(quest, giver)
  // «Entrégala a {giver}» needs a name; without one the neutral line is the honest one.
  const completionKey = completion.key === "completion.npc" && !giver ? "completion.neutral" : completion.key

  return (
    <>
      {stationery && (
        <>
          <span aria-hidden className="ms-mb-t" style={stationeryVars(stationery)} />
          <div className="ms-mb-lh" style={stationeryVars(stationery)}>
            <Letterhead row={stationery} />
            <span aria-hidden className="ms-mb-w" />
          </div>
        </>
      )}
      <div className="flex items-start gap-3.5">
        <Seal state={sealOf(quest)} size={52} label />
        <div className="min-w-0 flex-1">
          {Title && <Title className="text-[28px] font-semibold leading-[1.1] text-ms-ink-1">{quest.name}</Title>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 text-[15px] text-ms-ink-3">
            {npc?.skin ? <NpcPortrait skin={npc.skin} size={26} /> : null}
            {npc &&
              (giverPage ? (
                <Link href={giverPage} className={GIVER_LINK}>
                  {tLetter("from", { name: npc.name })}
                </Link>
              ) : (
                <span>{tLetter("from", { name: npc.name })}</span>
              ))}
            {quest.category && <span>{quest.category}</span>}
            {level > 0 && <span>{tLetter("level", { level })}</span>}
            {quest.repeatable && <span className="ms-req">{tLetter("repeatable")}</span>}
          </div>
        </div>
        {actions}
      </div>

      <div className="ms-carta-cols">
        <div>
          {quest.logText && <p className="ms-typed text-[15px]">{quest.logText}</p>}

          {objectives.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="ms-eti">{tLetter("objectives")}</h3>
              <ul className="ms-ck flex flex-col gap-2">
                {objectives.map((objective, index) => {
                  const done = objective.progress >= objective.total
                  return (
                    <li key={`${objective.name}-${index}`} className="flex items-center gap-2.5">
                      <span data-ck={done ? "on" : "off"} aria-hidden="true" />
                      <ItemSprite name={objectiveSprite(objective)} size={22} glyph="" />
                      <span className={done ? "flex-1 text-ms-ink-3 line-through" : "flex-1 font-semibold"}>
                        {objective.name}
                      </span>
                      <span className="text-[15px] font-semibold">
                        {objective.progress}/{objective.total}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {ready && <p className="ms-eti !text-ms-ink-1">{t(completionKey, completion.values)}</p>}
        </div>

        <div>
          {(note || giver) && (
            <blockquote
              className="m-0 border-l-[3px] border-ms-seal-available pl-3.5"
              style={stationery ? { borderLeftColor: stationery.seal } : undefined}
            >
              {note && <p className="ms-hand-note">{note}</p>}
              {giver && (
                <p className="pt-1 text-[15px] text-ms-ink-3">
                  —{" "}
                  {giverPage ? (
                    <Link href={giverPage} className={GIVER_LINK}>
                      {giver}
                    </Link>
                  ) : (
                    giver
                  )}
                </p>
              )}
            </blockquote>
          )}

          {rewards.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="ms-eti">{tLetter("rewards")}</h3>
              <ul className="flex flex-wrap gap-2">
                {rewards.map((reward) => (
                  <li
                    key={reward.item}
                    className="flex items-center gap-2 rounded-[2px] border border-ms-paper-edge/60 bg-[rgba(255,250,232,.5)] py-1 pl-1.5 pr-2.5"
                  >
                    <ItemSprite name={spriteName(reward.item)} size={22} glyph="" />
                    <span className="font-semibold">
                      {itemLabel(reward.item)} ×{reward.count}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {missing.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="ms-eti">{t("missing.title")}</h3>
              <ul className="flex list-disc flex-col gap-1 pl-5 marker:text-ms-ink-3">
                {missing.map((item, index) => (
                  <li key={`${item.kind}-${index}`} className="text-[15px] leading-[1.3]">
                    <MissingLine item={item} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {giverLocations(dialogs, quest).length > 0 && (
            <Link href={mapHref(quest.id)} className="ms-btn ms-btn-line self-start">
              {tMap("link")}
            </Link>
          )}

          {inGame && status !== "COMPLETED" && status !== "FAILED" && <WaypointControl quest={quest} />}

          {active &&
            (tracked ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <p ref={statusRef} tabIndex={-1} role="status" className="text-[15px] font-semibold text-ms-ink-3 outline-none">
                  {tLetter("tracking")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    landOn.current = "pin"
                    untrack(quest)
                  }}
                  className="ms-btn ms-btn-line"
                >
                  {tLetter("untrack")}
                </button>
              </div>
            ) : (
              <button
                ref={pinRef}
                type="button"
                onClick={() => {
                  landOn.current = null
                  const outcome = track(quest)
                  if (outcome === "pinned") onTracked?.()
                  // Three are pinned: the prompt opens, and once the player replaces one this
                  // button is gone, so focus goes to the status line that takes its place.
                  else if (outcome === "ask") landOn.current = "status"
                }}
                className="ms-btn ms-btn-ink self-start"
              >
                {tLetter("track")}
              </button>
            ))}
        </div>
      </div>

      <ChainLines quest={quest} quests={quests} />
    </>
  )
}
