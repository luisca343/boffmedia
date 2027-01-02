"use client"

import type { CSSProperties } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { NPC, QuestData } from "../_types"
import type { Dir } from "../_utils/geo"
import { PAPER_CLASS, paperType } from "../_utils/paper"
import { missionHref, nextObjective, tiltFor } from "../_utils/quests"
import { completionCopy, isReady, sealOf } from "../_utils/status"
import { stationeryFor, stationeryVars } from "../_utils/stationery"
import { giverHref, StationeryLayers } from "./QuestSheet"
import { EventBand, EventChip, PaperClip, PaperTabs, type PaperEvent } from "./QuestPaper"
import { Seal } from "./Seal"
import { NpcPortrait } from "./NpcPortrait"

/** Where the giver is from the player: a bearing in the same dimension, or the world they stand in. */
export type TrackedRoute = { blocks: number; dir: Dir } | { world: string }

/** The pips only read up to five; past that the count alone does. */
const MAX_PIPS = 5

/**
 * A quest the player is on, pinned in En ruta with a gold pin. The title is a
 * link to the quest's page; the strip at the foot says which way to walk.
 *
 * With several papers the strip is also the compass picker: it names the bearing of every
 * paper but the one the Rumbo plaque follows, which says «En la brújula» instead, so a distance
 * is only ever written once. `onRelease` adds «Desclavar»; the stand-in paper, which the player
 * never pinned, has nothing to release.
 */
export function TrackedQuestPaper({
  quest,
  giver,
  giverPage,
  route,
  compass,
  event,
  now = 0,
  onRelease,
}: {
  quest: QuestData
  giver?: NPC
  /** The giver's personaje page (`giverHref`); without it the name is plain text. */
  giverPage?: string | null
  route?: TrackedRoute
  /** Several papers share one plaque: the strip becomes the button that points it here. */
  compass?: { active: boolean; onPick: () => void }
  /** The open event this quest belongs to: its band and «Evento · time left» from `now` (`useOpenEvents().now`). */
  event?: PaperEvent
  now?: number
  /** «Desclavar»: takes this paper off En ruta. */
  onRelease?: () => void
}) {
  const t = useTranslations("misiones.trackedQuest")
  const tMain = useTranslations("misiones")
  const tRuta = useTranslations("misiones.enRuta")
  const tDirs = useTranslations("misiones.enRuta.dirs")

  const type = paperType(quest)
  const stationery = stationeryFor(quest)
  const next = nextObjective(quest)
  const ready = isReady(quest)

  const routeText = route
    ? "world" in route
      ? t("world", { world: route.world })
      : t("bearing", { blocks: route.blocks, dir: tDirs(route.dir) })
    : ""

  const completion = completionCopy(quest, giver?.name)
  // «Entrégala a {giver}» needs a name; without one the neutral line is the honest one.
  const completionKey = completion.key === "completion.npc" && !giver?.name ? "completion.neutral" : completion.key

  return (
    <article
      className={cn(PAPER_CLASS[type], "ms-ru-card")}
      style={{ "--r": `${tiltFor(quest.id).toFixed(2)}deg` } as CSSProperties}
    >
      <span aria-hidden className="ms-pin-c ms-pin-oro" />
      {(type === "checklist" || type === "lab") && <PaperClip />}
      <div className={cn("ms-pp-b", stationery && "ms-mb-b", event && type !== "strip" && "ms-evt-b")} style={stationery ? stationeryVars(stationery) : undefined}>
        {event && <EventBand title={event.title} strip={type === "strip"} />}
        {stationery && <StationeryLayers row={stationery} />}
        <div className="flex items-center gap-2">
          <Seal state={sealOf(quest)} size={30} label className="min-w-0 flex-1" />
          {onRelease && (
            <button
              type="button"
              onClick={onRelease}
              aria-label={tRuta("release", { name: quest.name })}
              title={tRuta("release", { name: quest.name })}
              className="ms-ru-soltar"
            >
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7M4 4l16 16" />
              </svg>
            </button>
          )}
        </div>

        <h3 className="text-[21px] font-semibold leading-[1.12] text-ms-ink-1">
          <Link href={missionHref(quest.id)} data-quest-title={quest.id} className="text-inherit no-underline hover:underline">
            {quest.name}
          </Link>
        </h3>

        {event && <EventChip closesAt={event.closesAt} now={now} />}

        {giver && (
          <div className="flex items-center gap-2 text-[15px] text-ms-ink-3">
            {giver.skin ? <NpcPortrait skin={giver.skin} size={26} /> : null}
            {giverPage ? (
              <Link href={giverPage} className="inline-flex min-h-6 min-w-0 items-center truncate text-inherit underline underline-offset-[3px]">
                {giver.name}
              </Link>
            ) : (
              <span className="min-w-0 truncate">{giver.name}</span>
            )}
          </div>
        )}

        <div className="flex flex-col gap-[3px] border-t border-ms-ink-1/30 pt-2">
          {ready ? (
            <p className="text-[18px] font-semibold leading-[1.18] text-ms-ink-1">{tMain(completionKey, completion.values)}</p>
          ) : quest.storyTransition ? (
            quest.logText ? <p>{quest.logText}</p> : null
          ) : next ? (
            <>
              <p className="ms-eti">{(quest.storyHistory || quest.id === 10000) && quest.logText ? tMain("story.now") : t("next")}</p>
              <p className="text-[18px] font-semibold leading-[1.18] text-ms-ink-1">{(quest.storyHistory || quest.id === 10000) && quest.logText ? quest.logText : next.name}</p>
              <div className="flex items-center gap-2 pt-0.5">
                {next.total <= MAX_PIPS && (
                  <span aria-hidden className="flex gap-[3px]">
                    {Array.from({ length: next.total }, (_, index) => (
                      <span
                        key={index}
                        className={cn("h-2 w-4 border-[1.5px] border-solid border-[#24170C]", index < next.progress ? "bg-[#24170C]" : "bg-transparent")}
                      />
                    ))}
                  </span>
                )}
                <span className="text-[15px] font-semibold text-ms-ink-1">
                  {next.progress}/{next.total}
                </span>
              </div>
            </>
          ) : (
            // No objectives listed (talk or hand-in quests): say where to go, never leave the step blank.
            <>
              <p className="ms-eti">{(quest.storyHistory || quest.id === 10000) && quest.logText ? tMain("story.now") : t("next")}</p>
              <p className="text-[18px] font-semibold leading-[1.18] text-ms-ink-1">
                {giver?.name ? t("talkTo", { giver: giver.name }) : t("noSteps")}
              </p>
            </>
          )}
        </div>

        {route &&
          (compass ? (
            <button
              type="button"
              aria-pressed={compass.active}
              aria-label={compass.active ? undefined : `${routeText} — ${tRuta("pointCompass")}`}
              onClick={compass.onPick}
              className="ms-ru-rumbo ms-ru-rumbo-btn"
            >
              <span>{compass.active ? tRuta("onCompass") : routeText}</span>
            </button>
          ) : (
            <p className="ms-ru-rumbo mt-auto bg-[rgba(255,252,240,.5)]">
              <span>{routeText}</span>
            </p>
          ))}
        {type === "strip" && <PaperTabs />}
      </div>
    </article>
  )
}
