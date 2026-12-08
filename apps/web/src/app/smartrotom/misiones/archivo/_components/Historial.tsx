"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import type { QuestData } from "../../_types"
import { BoardMemo } from "../../_components/BoardStatus"
import { Seal } from "../../_components/Seal"
import { missionHref } from "../../_utils/quests"
import { normalizeStatus, sealOf } from "../../_utils/status"

/** Historial — the quests that are over, completed first, each opening its own page. */
export function Historial({ quests }: { quests: QuestData[] }) {
  const t = useTranslations("misiones.archivo.historial")

  // Data order within each group (OQ-04): the game gives no close date to sort by.
  const closed = useMemo(
    () => [
      ...quests.filter((q) => normalizeStatus(q) === "COMPLETED"),
      ...quests.filter((q) => normalizeStatus(q) === "FAILED"),
    ],
    [quests],
  )

  if (closed.length === 0) return <BoardMemo role="status">{t("empty")}</BoardMemo>

  return (
    <section aria-label={t("ariaLabel")} className="ms-pp ms-papel-viejo ms-rC max-w-[40rem]">
      <span aria-hidden="true" className="ms-clavo ms-pin-hierro ms-pin-i" />
      <span aria-hidden="true" className="ms-clavo ms-pin-hierro ms-pin-d" />
      <div className="ms-pp-b gap-2 px-5 py-4">
        <h2 className="ms-eti !text-ms-tinta-suave">{t("title", { count: closed.length })}</h2>
        <ul className="flex flex-col">
          {closed.map((quest, index) => (
            <li
              key={quest.id}
              className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 ${index > 0 ? "border-t border-dashed border-ms-tinta-suave/50" : ""}`}
            >
              <Link
                href={missionHref(quest.id)}
                className="min-h-6 text-[18px] font-semibold text-ms-tinta underline decoration-ms-cordel-oscuro underline-offset-4"
              >
                {quest.name}
              </Link>
              <Seal state={sealOf(quest)} size={24} label />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
