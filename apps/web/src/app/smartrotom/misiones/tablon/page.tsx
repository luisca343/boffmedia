"use client"

import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { BoardError, BoardLoading, BoardMemo, BoardReadOnly, BoardSlip } from "../_components/BoardStatus"
import { BoardFilters } from "../_components/BoardFilters"
import { BoardSign } from "../_components/BoardSign"
import { EventNotices } from "../_components/EventNotice"
import { QuestPaper, paperContext } from "../_components/QuestPaper"
import { Seal } from "../_components/Seal"
import { useBoard } from "../_hooks/useBoard"
import { useOpenEvents, usePlayerPosition } from "../_hooks/queries"
import type { SealState, SealStatus } from "../_types"
import { missingFor } from "../_utils/missing"
import { npcForQuest, questCounts, resolveQuest, searchQuests } from "../_utils/quests"
import { normalizeStatus } from "../_utils/status"

const BOARD_HREF = "/smartrotom/misiones/tablon"

/** The board's reading order: under way, on offer, sealed, then the history. */
const ORDER: Record<SealStatus, number> = { ACTIVE: 0, AVAILABLE: 1, LOCKED: 2, COMPLETED: 3, FAILED: 4 }

const KEY_SEALS: SealState[] = ["available", "active", "ready", "locked", "completed", "failed"]

/** The legend, pinned like one more paper: what the pin and the six seals mean. */
function BoardKey() {
  const t = useTranslations("misiones.boardKey")
  return (
    <div className="ms-clave self-start">
      <span aria-hidden="true" className="ms-clavo ms-pin-hierro ms-pin-i" />
      <ul aria-label={t("ariaLabel")}>
        <li className="ms-clave-t">{t("title")}</li>
        <li>
          <span aria-hidden="true" className="ms-pin-oro relative flex-none" />
          {t("pinned")}
        </li>
        {KEY_SEALS.map((state) => (
          <li key={state}>
            <Seal state={state} size={22} label />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** El Tablón — the board itself. Thin: it filters, then hangs papers. */
function TablonBoard() {
  const t = useTranslations("misiones.board")
  const tStates = useTranslations("misiones.states")
  const format = useFormatter()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { quests, npcs, dialogs, isLoading, error, staleRead, readAt, refetch, open, openQuest, trackedQuests, source } = useBoard()
  const { events, byQuest, now } = useOpenEvents(source === "game" || source === "api")

  const { position } = usePlayerPosition()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState<SealStatus | "ALL">("ALL")

  const counts = useMemo(() => questCounts(quests), [quests])

  const papers = useMemo(() => {
    let list = status === "ALL" ? quests : quests.filter((quest) => normalizeStatus(quest) === status)
    list = searchQuests(list, search, npcs)
    return [...list].sort((a, b) => ORDER[normalizeStatus(a)] - ORDER[normalizeStatus(b)])
  }, [quests, npcs, status, search])

  // ?quest and the letter (DD-04): the param raises the letter once; closing the
  // letter drops the param. «pending» = asked for, not yet on screen.
  const rawQuest = params.get("quest")
  const handled = useRef<string | null>(null)
  const phase = useRef<"pending" | "shown" | null>(null)

  useEffect(() => {
    if (rawQuest == null) {
      handled.current = null
      return
    }
    if (isLoading || error || handled.current === rawQuest) return
    handled.current = rawQuest
    const quest = resolveQuest(quests, rawQuest)
    if (!quest) return
    phase.current = "pending"
    open(quest)
  }, [rawQuest, quests, isLoading, error, open])

  useEffect(() => {
    if (openQuest && phase.current === "pending") phase.current = "shown"
    else if (!openQuest && phase.current === "shown") {
      phase.current = null
      handled.current = null
      router.replace(pathname, { scroll: false })
    }
  }, [openQuest, router, pathname])

  if (isLoading) return <BoardLoading />
  if (error) return <BoardError message={error} title={t("title")} />

  const unknownQuest = rawQuest != null && !resolveQuest(quests, rawQuest)
  const filtering = status !== "ALL" || search.trim() !== ""

  return (
    <div className="flex min-h-full flex-col gap-5 [@media(max-height:560px)]:gap-3">
      <BoardSign title={t("title")} count={papers.length} />

      <BoardReadOnly />

      {staleRead && (
        <BoardSlip action={{ label: tStates("retry"), onClick: () => void refetch() }}>
          {tStates("stale", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
        </BoardSlip>
      )}

      {unknownQuest && (
        <BoardSlip action={{ label: t("backToBoard"), href: BOARD_HREF }}>{t("notOnBoard")}</BoardSlip>
      )}

      <EventNotices events={events} now={now} />

      <BoardFilters search={search} onSearch={setSearch} status={status} onStatus={setStatus} counts={counts} />

      {papers.length === 0 ? (
        quests.length === 0 ? (
          <BoardMemo role="status">{t("emptyBoard")}</BoardMemo>
        ) : (
          <BoardMemo
            role="status"
            action={
              filtering
                ? {
                    label: t("viewAll"),
                    onClick: () => {
                      setSearch("")
                      setStatus("ALL")
                    },
                  }
                : undefined
            }
          >
            {t("emptyFiltered")}
          </BoardMemo>
        )
      ) : (
        <div className="ms-cae grid gap-9 [grid-template-columns:repeat(auto-fill,minmax(min(17.5rem,100%),1fr))]">
          {papers.map((quest) => (
            <QuestPaper
              key={quest.id}
              quest={quest}
              giver={npcForQuest(npcs, quest)}
              missing={missingFor(quest, quests, dialogs).length}
              context={paperContext(quest, quests, dialogs, position)}
              selected={openQuest?.id === quest.id}
              tracked={trackedQuests.some((q) => q.id === quest.id)}
              event={byQuest.get(quest.id)}
              now={now}
              onOpen={() => open(quest)}
            />
          ))}
        </div>
      )}

      <BoardKey />
    </div>
  )
}

export default function TablonPage() {
  return (
    <Suspense fallback={<BoardLoading />}>
      <TablonBoard />
    </Suspense>
  )
}
