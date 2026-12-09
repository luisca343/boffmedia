"use client"

import { useParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { BoardError, BoardLoading, BoardSlip } from "../../_components/BoardStatus"
import { BoardSign } from "../../_components/BoardSign"
import { QuestSheet } from "../../_components/QuestSheet"
import { useBoard } from "../../_hooks/useBoard"
import { resolveQuest } from "../../_utils/quests"

const BOARD_HREF = "/smartrotom/misiones/tablon"

/** Misión — one encargo as its own page: the sheet large, with the chain and the giver linked. */
export default function MisionPage() {
  const t = useTranslations("misiones.mision")
  const tBoard = useTranslations("misiones.board")
  const tStates = useTranslations("misiones.states")
  const format = useFormatter()
  const { id } = useParams<{ id: string }>()
  const { quests, isLoading, error, staleRead, readAt, refetch } = useBoard()

  if (isLoading) return <BoardLoading />
  if (error) return <BoardError message={error} title={t("title")} />

  const quest = resolveQuest(quests, id)

  return (
    <div className="flex min-h-full flex-col gap-5">
      <BoardSign title={quest?.name ?? t("title")} />

      {staleRead && (
        <BoardSlip action={{ label: tStates("retry"), onClick: () => void refetch() }}>
          {tStates("stale", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
        </BoardSlip>
      )}

      {quest ? (
        <article aria-label={quest.name} className="ms-carta ms-cae !w-[min(960px,100%)]">
          <QuestSheet quest={quest} />
        </article>
      ) : (
        <BoardSlip action={{ label: tBoard("backToBoard"), href: BOARD_HREF }}>{tBoard("notOnBoard")}</BoardSlip>
      )}
    </div>
  )
}
