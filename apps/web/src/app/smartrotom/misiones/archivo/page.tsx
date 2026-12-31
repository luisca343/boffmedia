"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { BoardError, BoardLoading, BoardSlip } from "../_components/BoardStatus"
import { BoardSign } from "../_components/BoardSign"
import { useBoard } from "../_hooks/useBoard"
import { characterKey } from "../_utils/quests"
import { normalizeStatus } from "../_utils/status"
import { Recuerdos } from "./_components/Recuerdos"
import { Botin } from "./_components/Botin"
import { Historial } from "./_components/Historial"
import { Personajes } from "./_components/Personajes"

const TABS = ["personajes", "botin", "historial", "recuerdos"] as const
type Tab = (typeof TABS)[number]

const ARCHIVO = "/smartrotom/misiones/archivo"

/** Unknown or missing `?tab=` falls to the first tag. */
const tabOf = (raw: string | null): Tab => (TABS as readonly string[]).includes(raw ?? "") ? (raw as Tab) : "personajes"

/** Archivo — who you know, what you were given and what is over, as four tags. */
function ArchivoBoard() {
  const t = useTranslations("misiones.archivo")
  const tStates = useTranslations("misiones.states")
  const format = useFormatter()
  const params = useSearchParams()
  const { quests, dialogs, posters, galleryKey, isLoading, error, staleRead, readAt, refetch } = useBoard()


  const tab = tabOf(params.get("tab"))
  const closedCount = quests.filter((q) => ["COMPLETED", "FAILED"].includes(normalizeStatus(q))).length
  const characterCount = new Set(dialogs.flatMap((d) => (d.npcLocations ?? []).map(characterKey))).size
  const rewardCount = new Set(quests.flatMap((q) => (q.rewards ?? []).map((r) => r.item))).size
  const counts: Record<Tab, number | null> = { personajes: characterCount, botin: rewardCount, historial: closedCount, recuerdos: null }

  return (
    <div className="flex min-h-full flex-col gap-5 [@media(max-height:560px)]:gap-3">
      <BoardSign title={t("title")}>
        <p className="ms-etiq">
          <span className="ms-etiq-b">{t("subtitle")}</span>
        </p>
      </BoardSign>

      {staleRead && tab !== "recuerdos" && (
        <BoardSlip action={{ label: tStates("retry"), onClick: () => void refetch() }}>
          {tStates("stale", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
        </BoardSlip>
      )}

      <nav aria-label={t("tabsLabel")} className="ms-colgs">
        {TABS.map((key) => (
          <Link
            key={key}
            href={`${ARCHIVO}?tab=${key}`}
            replace
            scroll={false}
            aria-current={tab === key ? "page" : undefined}
            className="ms-colg text-[#2E2010] no-underline aria-[current=page]:border-[#24170C] aria-[current=page]:text-[#24170C] aria-[current=page]:[background:linear-gradient(rgba(255,252,238,.92),rgba(246,236,206,.9))] aria-[current=page]:shadow-[0_0_0_2px_#F5D785,0_5px_6px_-1px_rgba(20,10,0,.65)]"
          >
            {t(`tabs.${key}`)}
            {counts[key] !== null && !isLoading && !error && <span className="ms-colg-n">{counts[key]}</span>}
          </Link>
        ))}
      </nav>

      {isLoading ? <BoardLoading>{t("loading")}</BoardLoading> : error ? (
        <BoardError message={error} title={t("title")} />
      ) : tab === "recuerdos" ? (
        <Recuerdos key={galleryKey} posters={posters} retry={() => void refetch()} />
      ) : <>
      {tab === "personajes" && <Personajes dialogs={dialogs} quests={quests} />}
      {tab === "botin" && <Botin quests={quests} />}
      {tab === "historial" && <Historial quests={quests} />}
      </>}
    </div>
  )
}

export default function ArchivoPage() {
  return (
    <Suspense fallback={<BoardLoading />}>
      <ArchivoBoard />
    </Suspense>
  )
}
