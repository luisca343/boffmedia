"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { useBoard } from "../_hooks/useBoard"
import { usePlayerPosition, useQuestAction } from "../_hooks/queries"
import { useReducedMotion } from "../../_hooks/useReducedMotion"
import { ApiError } from "@/services/http/core"
import { useWaypoint } from "../_hooks/useWaypoint"
import type { IDialogue, Missing, QuestData } from "../_types"
import { availableActions, failureOf, outcomeOf, type ActionFailure, type ActionOutcome, type QuestActionKind } from "../_utils/actions"
import { nearestLocation, type PlayerPos } from "../_utils/geo"
import { Extras } from "./Extras"
import { readDelivery } from "../_utils/delivery"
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

/** The note for each outcome, by what the server said happened (not by the button pressed). */
const OUTCOME_NOTE: Record<ActionOutcome, string> = {
  accepted: "accept.done",
  finished: "finish.done",
  abandoned: "abandon.done",
  neutral: "neutral",
}

/**
 * The website's quest controls (A17: in game the giver's dialog stays, so the sheet never mounts this
 * there). Aceptar for what can be accepted, Abandonar (after an inline confirm: it loses the progress)
 * for what is active, Terminar only for an Instant quest whose objectives are all met. Every outcome
 * lands in one live region, chosen from the status the server returned, and focus moves to it (and it
 * scrolls into view) once the action settles. While pending the pressed button stays focusable
 * (aria-disabled plus a guard) so focus does not drop to the page.
 */
function QuestActions({ quest }: { quest: QuestData }) {
  const t = useTranslations("misiones.actions")
  const act = useQuestAction()
  const rules = availableActions(quest)
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState<ActionOutcome | null>(null)
  const [failure, setFailure] = useState<ActionFailure | null>(null)
  const abandonRef = useRef<HTMLButtonElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const noteRef = useRef<HTMLParagraphElement>(null)
  const returnTo = useRef<"abandon" | "note" | null>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (confirming) keepRef.current?.focus()
  }, [confirming])

  useEffect(() => {
    const target = returnTo.current === "abandon" ? abandonRef.current : returnTo.current === "note" ? noteRef.current : null
    returnTo.current = null
    if (!target) return
    target.focus({ preventScroll: true })
    // The letter scrolls inside its dialog: keep the note (or Abandonar) fully in view at 854x432.
    target.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" })
  }, [done, failure, confirming, reduceMotion])

  const run = (action: QuestActionKind) => {
    if (act.isPending) return
    setConfirming(false)
    setDone(null)
    setFailure(null)
    act.mutate(
      { questId: quest.id, action },
      {
        onSuccess: (result) => {
          returnTo.current = "note"
          setDone(outcomeOf(action, result?.status))
        },
        onError: (error) => {
          returnTo.current = "note"
          setFailure(error instanceof ApiError ? failureOf(error.statusCode, error.code) : "generic")
        },
      },
    )
  }

  const pending = act.isPending
  const label = (action: QuestActionKind) => (pending && act.variables?.action === action ? t(`${action}.pending`) : t(`${action}.label`))
  const nothing = !rules.accept && !rules.abandon && !rules.finish
  const busy = { "aria-disabled": pending || undefined, "aria-busy": pending || undefined } as const

  return (
    <div className="flex flex-col gap-2.5">
      {rules.deliverToGiver && <p className="text-[15px] leading-[1.3] text-ms-ink-2">{t("onlyAbandon")}</p>}

      {!nothing && !confirming && (
        <div className="flex flex-wrap items-center gap-2">
          {rules.accept && (
            <button type="button" {...busy} onClick={() => run("accept")} className="ms-btn ms-btn-ink">
              {label("accept")}
            </button>
          )}
          {rules.finish && (
            <button type="button" {...busy} onClick={() => run("finish")} className="ms-btn ms-btn-ink">
              {label("finish")}
            </button>
          )}
          {rules.abandon && (
            <button
              ref={abandonRef}
              type="button"
              {...busy}
              onClick={() => {
                if (pending) return
                setDone(null)
                setFailure(null)
                setConfirming(true)
              }}
              className="ms-btn ms-btn-line"
            >
              {label("abandon")}
            </button>
          )}
        </div>
      )}

      {confirming && (
        <div
          role="group"
          aria-label={t("abandon.confirmTitle", { name: quest.name })}
          className="flex flex-col gap-2 border-l-[5px] border-[#A32B12] bg-[rgba(163,43,18,.07)] py-2 pl-3.5 pr-2"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation()
              returnTo.current = "abandon"
              setConfirming(false)
            }
          }}
        >
          <p className="text-[16px] font-semibold leading-tight text-[#861F0E]">{t("abandon.confirmTitle", { name: quest.name })}</p>
          <p className="text-[15px] leading-[1.3] text-ms-ink-1">{t("abandon.confirmBody")}</p>
          <div className="flex flex-wrap gap-2">
            <button
              ref={keepRef}
              type="button"
              className="ms-btn ms-btn-line"
              onClick={() => {
                returnTo.current = "abandon"
                setConfirming(false)
              }}
            >
              {t("abandon.keep")}
            </button>
            <button
              type="button"
              className="ms-btn ms-btn-ink !border-[#A32B12] !bg-[#A32B12] !text-[#FFF6E0]"
              onClick={() => {
                // The confirm unmounts at press time: focus goes to Abandonar («Abandonando…»), never <body>.
                returnTo.current = "abandon"
                run("abandon")
              }}
            >
              {t("abandon.yes")}
            </button>
          </div>
        </div>
      )}

      <p
        ref={noteRef}
        tabIndex={-1}
        role={failure ? "alert" : "status"}
        className={
          failure
            ? "border-l-[3px] border-[#861F0E] pl-3.5 text-[15px] font-semibold leading-[1.3] text-[#861F0E] !shadow-none !outline-none"
            : "text-[15px] font-semibold text-ms-ink-2 !shadow-none !outline-none"
        }
      >
        {failure ? t(`errors.${failure}`) : done ? t(OUTCOME_NOTE[done]) : ""}
      </p>
    </div>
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
  const { quests, npcs, dialogs, track, untrack, isTracked, source } = useBoard()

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
  const delivery = status === "COMPLETED" ? readDelivery(quest.entrega) : undefined
  const active = status === "ACTIVE"
  const ready = isReady(quest)
  const inGame = isMinecraft()
  // On the website an Instant quest that is ready has a Terminar button, so «Se completa sola»
  // (true in game, where CustomNPCs pops the completion) would contradict it.
  const remoteActions = source === "api" && !quest.storyHistory && quest.id !== 10000
  const finishHere = remoteActions && availableActions(quest).finish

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

          {(ready || finishHere) &&
            (finishHere ? (
              <p className="ms-eti !text-ms-ink-1">{t("actions.finishHere")}</p>
            ) : (
              <p className="ms-eti !text-ms-ink-1">{t(completionKey, completion.values)}</p>
            ))}
        </div>

        <div>
          {!!quest.storyHistory?.length && (
            <details className="ms-typed text-[15px]">
              <summary className="cursor-pointer">{t("story.history")}</summary>
              <ol>{quest.storyHistory.map((title, index) => <li key={index}>{title}</li>)}</ol>
            </details>
          )}

          {(note || giver) && (
            <blockquote
              className="m-0 border-l-[3px] border-ms-seal-available pl-3.5"
              style={stationery ? { borderLeftColor: stationery.seal } : undefined}
            >
              {note && (quest.storyHistory || quest.id === 10000 ? (
                <details>
                  <summary className="cursor-pointer">{t("story.reread")}</summary>
                  <p className="ms-hand-note">{note}</p>
                </details>
              ) : <p className="ms-hand-note">{note}</p>)}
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

          {delivery && (
            <section className="flex flex-col gap-2" role="status">
              <h3 className="ms-eti">{tLetter("delivery.title")}</h3>
              {delivery.estado === "pendiente" ? <p>{tLetter("delivery.pending")}</p> : (
                <Extras receipt={delivery.ref}>
                <ul className="flex flex-col gap-1">
                  {delivery.lineas.map(line => (
                    <li key={line.app}>{tLetter(`delivery.${line.estado}`, { app: line.app === "pc" ? "PC" : line.app })}</li>
                  ))}
                </ul>
                </Extras>
              )}
            </section>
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

          {remoteActions && <QuestActions key={quest.id} quest={quest} />}
        </div>
      </div>

      <ChainLines quest={quest} quests={quests} />
    </>
  )
}
