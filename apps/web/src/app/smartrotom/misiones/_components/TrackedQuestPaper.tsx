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
import { giverHref } from "./QuestSheet"
import { Seal } from "./Seal"
import { NpcPortrait } from "./NpcPortrait"

/** Where the giver is from the player: a bearing in the same dimension, or the world they stand in. */
export type TrackedRoute = { blocks: number; dir: Dir } | { world: string }

/** The pips only read up to five; past that the count alone does. */
const MAX_PIPS = 5

/**
 * The quest the player is on, pinned in En ruta with a gold pin. The title is a
 * link to the quest's page; the strip at the foot says which way to walk.
 */
export function TrackedQuestPaper({
  quest,
  giver,
  giverPage,
  route,
}: {
  quest: QuestData
  giver?: NPC
  /** The giver's personaje page (`giverHref`); without it the name is plain text. */
  giverPage?: string | null
  route?: TrackedRoute
}) {
  const t = useTranslations("misiones.trackedQuest")
  const tMain = useTranslations("misiones")
  const tDirs = useTranslations("misiones.enRuta.dirs")

  const type = paperType(quest)
  const next = nextObjective(quest)
  const ready = isReady(quest)

  const completion = completionCopy(quest, giver?.name)
  // «Entrégala a {giver}» needs a name; without one the neutral line is the honest one.
  const completionKey = completion.key === "completion.npc" && !giver?.name ? "completion.neutral" : completion.key

  return (
    <article
      className={cn(PAPER_CLASS[type], "ms-ru-card")}
      style={{ "--r": `${tiltFor(quest.id).toFixed(2)}deg` } as CSSProperties}
    >
      <span aria-hidden className="ms-pin-c ms-pin-oro" />
      <div className="ms-pp-b">
        {type === "letter" && (
          <>
            <span aria-hidden className="ms-crease" style={{ top: "41%" }} />
            <span aria-hidden className="ms-crease" style={{ top: "74%" }} />
          </>
        )}

        <Seal state={sealOf(quest)} size={30} label />

        <h3 className="text-[21px] font-semibold leading-[1.12] text-ms-ink-1">
          <Link href={missionHref(quest.id)} className="text-inherit no-underline hover:underline">
            {quest.name}
          </Link>
        </h3>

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
          ) : next ? (
            <>
              <p className="ms-eti">{t("next")}</p>
              <p className="text-[18px] font-semibold leading-[1.18] text-ms-ink-1">{next.name}</p>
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
              <p className="ms-eti">{t("next")}</p>
              <p className="text-[18px] font-semibold leading-[1.18] text-ms-ink-1">
                {giver?.name ? t("talkTo", { giver: giver.name }) : t("noSteps")}
              </p>
            </>
          )}
        </div>

        {route && (
          <p className="ms-ru-rumbo mt-auto bg-[rgba(255,252,240,.5)]">
            {"world" in route ? (
              <span>{t("world", { world: route.world })}</span>
            ) : (
              <span>{t("bearing", { blocks: route.blocks, dir: tDirs(route.dir) })}</span>
            )}
          </p>
        )}
      </div>
    </article>
  )
}
