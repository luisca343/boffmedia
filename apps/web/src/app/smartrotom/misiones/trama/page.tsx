"use client"

import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { BoardError, BoardLoading, BoardMemo, BoardSlip } from "../_components/BoardStatus"
import { BoardSign } from "../_components/BoardSign"
import { Seal } from "../_components/Seal"
import { giverOf, ThreadMargin, ThreadStack, ThreadWall, wallOrder } from "../_components/ThreadWall"
import { useBoard } from "../_hooks/useBoard"
import type { QuestData } from "../_types"
import { missingFor } from "../_utils/missing"
import { buildChains, missionHref, npcForQuest, questHref, questProgress } from "../_utils/quests"
import { normalizeStatus, SEAL_INK, SEAL_LABEL_KEY, sealOf } from "../_utils/status"

// Below 1180px the wall gives way to the stacked thread view (D18). The variants are written out
// in full where used: Tailwind cannot see a class built from a constant.
//
// From 1180px the wall and its side column are capped to what is left of the viewport (B-59):
// the viewport minus the nav, divided by the zoom this screen may carry (--ms-zoom, see the ms
// plugin), minus 20rem for the sign, the strip and the gaps. Both scroll inside the cap.

/** What the player can do with the picked paper, one sentence. */
function useNextStep(quest: QuestData) {
  const t = useTranslations("misiones.trama.next")
  const tTracked = useTranslations("misiones.trackedQuest")
  const { quests, dialogs, npcs } = useBoard()
  const status = normalizeStatus(quest)
  const progress = questProgress(quest)
  const giver = npcForQuest(npcs, quest)?.name ?? dialogs.find((d) => d.id === quest.dialogId)?.npcLocations?.[0]?.name ?? null

  if (status === "ACTIVE") {
    if (sealOf(quest) === "ready") return t("ready")
    // The game lists no objectives (talk or hand-in quests): never invent one, say where to go.
    if (progress.total === 0) return giver ? tTracked("talkTo", { giver }) : tTracked("noSteps")
    return t("active", { current: Math.min(progress.done + 1, progress.total), total: progress.total })
  }
  if (status === "AVAILABLE") return giver ? t("available", { giver }) : t("availableNoGiver")
  if (status === "LOCKED") return t("locked", { count: missingFor(quest, quests, dialogs).length })
  if (status === "FAILED") return quest.repeatable ? t("failedRepeat") : t("failed")
  return t("completed")
}

/** The strip under the wall: the picked paper, its next step, and where to go from it. */
function NextStepStrip({ quest, onSelect, className }: { quest: QuestData; onSelect: (id: number) => void; className?: string }) {
  const t = useTranslations("misiones.trama")
  const tMain = useTranslations("misiones")
  const { quests, dialogs, npcs } = useBoard()
  // «Paso n de m» only for a quest that sits in a chain; a loose quest has no step.
  const chain = buildChains(quests).chains.find((line) => line.some((q) => q.id === quest.id))
  const index = chain ? chain.findIndex((q) => q.id === quest.id) : -1
  const seal = sealOf(quest)
  const next = quests.find((q) => q.id === quest.nextQuest)
  const text = useNextStep(quest)

  const giver = giverOf(quest, dialogs, npcs)

  return (
    <section aria-label={t("stripLabel")} className={cn("ms-pp ms-papel-viejo ms-rA flex-none", className)}>
      <span aria-hidden className="ms-clavo ms-pin-oro ms-pin-c" />
      <div className="ms-pp-b !flex-row flex-wrap items-stretch gap-x-6 gap-y-3 !px-5 !py-4">
        <div className="hidden min-w-[17rem] flex-1 basis-[19rem] [@media(max-width:1179px)]:block">
          <ThreadStack quest={quest} onSelect={onSelect} />
        </div>

        <div role="status" className="flex min-w-[15rem] flex-[1.4_1_20rem] flex-col justify-center gap-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Seal state={seal} size={36} />
            <div className="min-w-0">
              <p className="ms-lab" style={{ color: SEAL_INK[seal] }}>
                {tMain(SEAL_LABEL_KEY[seal])}
                {chain && index >= 0 ? <span className="text-ms-tinta-suave"> · {t("step", { index: index + 1, count: chain.length })}</span> : null}
              </p>
              <h2 className="text-[20px] font-semibold leading-[1.1] text-ms-tinta">{quest.name}</h2>
            </div>
          </div>
          <p className="ms-eti !text-ms-tinta-suave">{t("nextTitle")}</p>
          <p className="ms-typed !text-[15px] !leading-[1.3]">{text}</p>
          {next ? <p className="text-[15px] text-ms-tinta-suave">{t("unlocks", { name: next.name })}</p> : null}
        </div>

        <div className="flex flex-none flex-col items-stretch justify-center gap-2">
          <Link href={missionHref(quest.id)} className="ms-btn ms-btn-ink">
            {t("openMission")}
          </Link>
          <Link href={questHref(quest.id)} className="ms-btn ms-btn-line">
            {t("openBoard")}
          </Link>
          {giver?.name ? (
            <Link href={giver.href} className="ms-btn ms-btn-line">
              {t("seeGiver", { giver: giver.name })}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/** The picks for the stacked view: every paper of the wall, one tag each. */
function PickList({ quests, selectedId, onSelect }: { quests: QuestData[]; selectedId: number | null; onSelect: (id: number) => void }) {
  const t = useTranslations("misiones.threadWall")
  return (
    <div role="group" aria-label={t("pickLabel")} className="hidden flex-wrap gap-2 [@media(max-width:1179px)]:flex">
      {quests.map((quest) => (
        <button
          key={quest.id}
          type="button"
          aria-pressed={quest.id === selectedId}
          onClick={() => onSelect(quest.id)}
          className={cn(
            "min-h-[2rem] scroll-my-3 border bg-ms-madera-carril px-2.5 text-[15px] font-semibold text-ms-tinta",
            quest.id === selectedId ? "border-ms-tinta shadow-[0_0_0_2px_#F5D785]" : "border-ms-cordel-oscuro",
          )}
        >
          {quest.name}
        </button>
      ))}
    </div>
  )
}

export default function LaTramaPage() {
  const t = useTranslations("misiones.trama")
  const tStates = useTranslations("misiones.states")
  const format = useFormatter()
  const { quests, isLoading, error, staleRead, readAt, refetch, selectedId, select, trackedQuests } = useBoard()

  if (isLoading) return <BoardLoading>{t("loading")}</BoardLoading>
  if (error) return <BoardError message={error} title={t("title")} />

  const order = wallOrder(quests)
  // The quest El Tablón last opened; else the one pinned to En ruta; else the first paper of the wall.
  const selected =
    quests.find((q) => q.id === selectedId) ?? trackedQuests[0] ?? order[0] ?? null

  return (
    <div className="flex min-h-full flex-col gap-4 [@media(max-height:560px)]:gap-2.5">
      <BoardSign title={t("title")} />

      {staleRead && (
        <BoardSlip action={{ label: tStates("retry"), onClick: () => void refetch() }}>
          {tStates("stale", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
        </BoardSlip>
      )}

      {quests.length === 0 || !selected ? (
        <BoardMemo role="status">{t("empty")}</BoardMemo>
      ) : (
        // One DOM order, the same one the eye reads: wide = wall, side column, strip; narrow = strip,
        // stack, picks, key and loose ends. The side column is rendered twice and one copy is display:none.
        <div className="flex flex-col gap-4 [@media(max-height:560px)]:gap-2.5 [@media(min-width:1180px)]:grid [@media(min-width:1180px)]:grid-cols-[minmax(0,1fr)_15.5rem] [@media(min-width:1180px)]:gap-x-5 [@media(min-width:1180px)]:gap-y-4">
          <ThreadWall
            selectedId={selected.id}
            onSelect={select}
            className={cn(
              "ms-scroll ms-scroll-vivo hidden scroll-py-4 overflow-x-hidden",
              "[@media(min-width:1180px)]:flex [@media(min-width:1180px)]:max-h-[calc((100dvh_-_var(--sr-nav-h,3rem))/var(--ms-zoom,1)_-_20rem)] [@media(min-width:1180px)]:min-h-[9rem] [@media(min-width:1180px)]:overflow-y-auto",
            )}
          />
          <ThreadMargin
            selectedId={selected.id}
            scroll
            className="hidden [@media(min-width:1180px)]:flex [@media(min-width:1180px)]:max-h-[calc((100dvh_-_var(--sr-nav-h,3rem))/var(--ms-zoom,1)_-_20rem)]"
          />
          <NextStepStrip quest={selected} onSelect={select} className="[@media(min-width:1180px)]:col-span-full" />
          <PickList quests={order} selectedId={selected.id} onSelect={select} />
          <ThreadMargin selectedId={selected.id} className="[@media(min-width:1180px)]:hidden" />
        </div>
      )}
    </div>
  )
}
