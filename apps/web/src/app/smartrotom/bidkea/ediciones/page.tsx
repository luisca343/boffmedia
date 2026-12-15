"use client"

import { useMemo, type ReactNode } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { toast } from "@/components/smartrotom/behavior/toast"
import { BkEmpty } from "../_components/CatalogueStates"
import { BTN, BTN_PRI, H1_TAB, HEAD_P, HEAD_TAB } from "../_components/classes"
import { EditionCard } from "../_components/EditionCard"
import { BIDKEA_BASE } from "../_components/TopBar"
import type { BidkeaPiece } from "../_hooks/apiTypes"
import { useCatalogue, useEditions } from "../_hooks/queries"
import { useCesta } from "../_hooks/useCesta"
import { usePieceParam } from "../_hooks/usePieceParam"
import { useCoarseNow } from "../_utils/edition"

// 440 px runs; 380 at in-game height, so 854 wide gets two columns instead of one and a half.
const EDS_GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(min(440px,100%),1fr))] gap-3.5 bkq-short:grid-cols-[repeat(auto-fill,minmax(min(380px,100%),1fr))] bkq-short:gap-2.5 bkq-phone:grid-cols-1"
const SKELETON = [0, 1, 2, 3]

/** Four placeholder run cards while the runs or the catalogue load (RF-66). */
function EditionsSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className={EDS_GRID}>
      {SKELETON.map((i) => (
        <div key={i} className="flex min-h-[190px] border border-bk-line bg-bk-paper bkq-short:min-h-[150px]">
          <i className="block w-[38%] animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
          <div className="flex flex-1 flex-col gap-2 p-3.5">
            <i className="block h-3 w-3/5 animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
            <i className="block h-5 w-2/5 animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
            <i className="block h-2 w-full animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
            <i className="mt-auto block h-[22px] w-[72px] animate-bk-pulse bg-bk-board motion-reduce:animate-none" />
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Ediciones: the numbered runs in catalogue order, each as a card in one of its states (on sale,
 * opening soon, sold out or closed, yours). The tab only shows when a run exists; opened by URL with
 * none, it says so. A run whose piece the catalogue no longer lists is not drawn (RF-59, RF-66).
 */
export default function EdicionesPage() {
  const t = useTranslations("bidkea.ediciones")
  const tPieza = useTranslations("bidkea.pieza")
  const catalogue = useCatalogue()
  const editions = useEditions()
  const cesta = useCesta()
  const now = useCoarseNow()
  const { slug: openSlug, open } = usePieceParam(catalogue.data)

  const bySlug = useMemo(() => new Map((catalogue.data ?? []).map((piece) => [piece.slug, piece])), [catalogue.data])
  const cards = useMemo(
    () =>
      (editions.data ?? []).flatMap((edition) => {
        const piece = bySlug.get(edition.slug)
        return piece ? [{ edition, piece }] : []
      }),
    [editions.data, bySlug],
  )
  const inCesta = useMemo(() => new Set(cesta.lines.map((line) => line.slug)), [cesta.lines])

  const add = (piece: BidkeaPiece) => {
    cesta.add(piece.slug, 1)
    toast(tPieza("added", { name: piece.name }), "success")
  }
  const retry = () => {
    if (catalogue.isError) void catalogue.refetch()
    if (editions.isError) void editions.refetch()
  }

  let body: ReactNode
  if (catalogue.isError || editions.isError)
    body = (
      <BkEmpty
        alert
        title={t("error.title")}
        body={t("error.body")}
        action={
          <button type="button" className={BTN_PRI} onClick={retry}>
            {t("error.retry")}
          </button>
        }
      />
    )
  else if (catalogue.isPending || editions.isPending) body = <EditionsSkeleton label={t("loading")} />
  else if (cards.length === 0)
    body = (
      <BkEmpty
        title={t("empty.title")}
        body={t("empty.body")}
        action={
          <Link href={BIDKEA_BASE} className={BTN}>
            {t("empty.cta")}
          </Link>
        }
      />
    )
  else
    body = (
      <div className={EDS_GRID}>
        {cards.map(({ edition, piece }) => (
          <EditionCard
            key={edition.slug}
            piece={piece}
            edition={edition}
            now={now}
            inCesta={inCesta.has(piece.slug)}
            selected={piece.slug === openSlug}
            onOpen={open}
            onAdd={add}
          />
        ))}
      </div>
    )

  return (
    <>
      <div className={HEAD_TAB}>
        <h1 className={H1_TAB}>{t("title")}</h1>
        <p className={HEAD_P}>{t("intro")}</p>
      </div>
      {body}
    </>
  )
}
