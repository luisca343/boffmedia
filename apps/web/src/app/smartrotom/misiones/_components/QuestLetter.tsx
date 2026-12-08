"use client"

import { useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { useBoard } from "../_hooks/useBoard"
import { usePlayerPosition } from "../_hooks/queries"
import { useWaypoint } from "../_hooks/useWaypoint"
import type { Missing, QuestData } from "../_types"
import { nearestLocation } from "../_utils/geo"
import { itemLabel, objectiveSprite, spriteName } from "../_utils/items"
import { missingFor } from "../_utils/missing"
import { giverLocations, handNote, npcForQuest, questHref } from "../_utils/quests"
import { completionCopy, isReady, normalizeStatus, sealOf } from "../_utils/status"
import { QuestChain } from "./QuestChain"
import { Seal } from "./Seal"
import { ItemSprite, NpcPortrait } from "./ui"

/** The scope-root classes the portal re-applies so the letter keeps the board's tokens. */
const SCOPE = "ms-app font-ms"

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

function MissingLine({ item }: { item: Missing }) {
  const t = useTranslations("misiones.missing")

  switch (item.kind) {
    case "quest":
      return (
        <Link
          href={questHref(item.id)}
          className="inline-flex min-h-7 items-center underline decoration-ms-gold-3 underline-offset-[3px]"
        >
          {t("quest", { name: item.name })}
        </Link>
      )
    case "dialog":
      return <span>{item.npcName ? t("dialog", { name: item.npcName }) : t("dialogUnknown")}</span>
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
 * The encargo as a letter in a dialog: ModalShell gives it role=dialog, Esc,
 * the Tab trap and focus return; this file only lays the sheet out.
 */
export function QuestLetter({ quest, onClose }: { quest: QuestData; onClose: () => void }) {
  const t = useTranslations("misiones")
  const tLetter = useTranslations("misiones.questLetter")
  const router = useRouter()
  const { quests, npcs, dialogs, track, isTracked } = useBoard()
  const closeRef = useRef<HTMLButtonElement>(null)

  const npc = npcForQuest(npcs, quest)
  const giver = npc?.name ?? ""
  const note = handNote(dialogs, quest)
  const missing = missingFor(quest, quests, dialogs)
  const level = quest.requirements?.requiredLevel ?? 0
  const objectives = quest.objectives ?? []
  const rewards = quest.rewards ?? []
  const active = normalizeStatus(quest) === "ACTIVE"
  const ready = isReady(quest)
  const inGame = isMinecraft()

  const completion = completionCopy(quest, giver)
  // «Entrégala a {giver}» needs a name; without one the neutral line is the honest one.
  const completionKey = completion.key === "completion.npc" && !giver ? "completion.neutral" : completion.key

  return (
    <ModalShell
      onClose={onClose}
      label={quest.name}
      scope={SCOPE}
      scrimClassName="z-[200] grid place-items-center overflow-y-auto bg-[rgba(20,12,6,.72)] p-3 sm:p-6"
      className="ms-carta ms-scroll max-h-[calc(100dvh_-_1.5rem)] overflow-y-auto outline-none sm:max-h-[calc(100dvh_-_3rem)]"
    >
      <div className="flex items-start gap-3.5">
        <Seal state={sealOf(quest)} size={52} label />
        <div className="min-w-0 flex-1">
          <h2 className="text-[28px] font-semibold leading-[1.1] text-ms-ink-1">{quest.name}</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 text-[15px] text-ms-ink-3">
            {npc?.skin ? <NpcPortrait skin={npc.skin} size={26} /> : null}
            {npc && <span>{tLetter("from", { name: npc.name })}</span>}
            {quest.category && <span>{quest.category}</span>}
            {level > 0 && <span>{tLetter("level", { level })}</span>}
            {quest.repeatable && <span className="ms-req">{tLetter("repeatable")}</span>}
          </div>
        </div>
        <button ref={closeRef} type="button" onClick={onClose} className="ms-btn ms-btn-line shrink-0">
          {tLetter("close")}
        </button>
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
            <blockquote className="m-0 border-l-[3px] border-ms-seal-available pl-3.5">
              {note && <p className="ms-hand-note">{note}</p>}
              {giver && <p className="pt-1 text-[15px] text-ms-ink-3">— {giver}</p>}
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

          {inGame && <WaypointControl quest={quest} />}

          {active &&
            (isTracked(quest) ? (
              <p role="status" className="text-[15px] font-semibold text-ms-ink-3">
                {tLetter("tracking")}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  track(quest)
                  // The button is replaced by its status line; keep focus inside the dialog.
                  closeRef.current?.focus()
                }}
                className="ms-btn ms-btn-ink self-start"
              >
                {tLetter("track")}
              </button>
            ))}
        </div>
      </div>

      <QuestChain quest={quest} quests={quests} onSelect={(next) => router.push(questHref(next.id))} />
    </ModalShell>
  )
}
