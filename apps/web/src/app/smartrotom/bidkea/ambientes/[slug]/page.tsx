"use client"

import { useMemo, type ReactNode } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { AmbienteScene } from "../../_components/AmbienteScene"
import { BkEmpty, CatalogueError, CatalogueSkeleton } from "../../_components/CatalogueStates"
import { BkIcon } from "../../_components/BkIcon"
import { BTN_PRI, FOCUS, H1, HEAD, HEAD_P, LG, LINK, MONO } from "../../_components/classes"
import { BIDKEA_BASE } from "../../_components/TopBar"
import type { BidkeaAmbiente, BidkeaPiece } from "../../_hooks/apiTypes"
import { useAmbientes, useCatalogue } from "../../_hooks/queries"
import { useCesta } from "../../_hooks/useCesta"
import { usePieceParam } from "../../_hooks/usePieceParam"
import { priceAmbiente, type AmbienteLine } from "../../_utils/ambientes"
import { fmtMoney } from "../../_utils/money"

const AMBIENTES = `${BIDKEA_BASE}/ambientes`
/**
 * The scene and the list at in-game height: what is left of the 336 px scroll area under the back
 * link and the title, so both end above the fold.
 */
const SHORT_H = "bkq-short:h-[248px]"
const SHORT_MAX_H = "bkq-short:max-h-[248px]"

/**
 * One ambiente: the room (baked scene, numbered tags) beside the numbered list of its pieces with
 * today's prices, the sum and «Añadir todo a la cesta». A tag or a row opens that piece's panel while
 * the ambiente stays; the open piece's row and tags are highlighted, and the scene steps back to its
 * still so the panel's stage holds the one WebGL context. A piece taken off sale since the build is
 * dimmed, keeps its place in the scene and is left out of the sum; «Añadir todo» skips it and the
 * cesta names it (RF-51, RF-52, RF-56). At in-game height the list is as tall as the scene, scrolls
 * on its own and keeps the sum and «Añadir todo» pinned under it, so the page's action is on screen.
 */
export default function AmbientePage() {
  const t = useTranslations("bidkea.ambientes.detail")
  const params = useParams<{ slug: string }>()
  const ambientes = useAmbientes()
  const catalogue = useCatalogue()
  const ambiente = ambientes.data?.find((candidate) => candidate.slug === params.slug) ?? null

  let body: ReactNode
  if (ambientes.isPending || catalogue.isPending) body = <CatalogueSkeleton />
  else if (catalogue.isError) body = <CatalogueError onRetry={() => void catalogue.refetch()} />
  else if (!ambiente)
    body = (
      <BkEmpty
        title={t("gone.title")}
        body={t("gone.body")}
        action={
          <Link href={AMBIENTES} className={BTN_PRI}>
            {t("gone.cta")}
          </Link>
        }
      />
    )
  else body = <Ambiente ambiente={ambiente} catalogue={catalogue.data ?? []} />

  return (
    <>
      <Link href={AMBIENTES} className={`${LINK} mb-1`}>
        <BkIcon name="left" className="!h-4 !w-4" />
        {t("back")}
      </Link>
      {body}
    </>
  )
}

function Ambiente({ ambiente, catalogue }: { ambiente: BidkeaAmbiente; catalogue: readonly BidkeaPiece[] }) {
  const t = useTranslations("bidkea.ambientes")
  const cesta = useCesta()
  const { slug: openSlug, open } = usePieceParam(catalogue)
  const priced = useMemo(() => priceAmbiente(ambiente, catalogue), [ambiente, catalogue])
  const names = useMemo(
    () => new Map(priced.lines.map((line) => [line.row.slug, line.piece?.name ?? line.row.name])),
    [priced],
  )

  // Every row goes in: addMany skips a piece no longer on sale and names it in its note (RF-52).
  const addLines = (lines: AmbienteLine<BidkeaPiece>[]) =>
    cesta.addMany(lines.map((line) => ({ slug: line.row.slug, qty: line.row.qty, name: line.piece?.name ?? line.row.name })))

  return (
    <>
      <div className={HEAD}>
        <h1 className={H1}>{ambiente.name}</h1>
        <p className={HEAD_P}>{ambiente.description}</p>
      </div>
      <div className="flex flex-wrap items-start gap-4 bkq-short:gap-3">
        <AmbienteScene
          ambiente={ambiente}
          names={names}
          live={!openSlug}
          selected={openSlug}
          onPick={open}
          className={`aspect-[4/3] max-h-[460px] min-w-0 flex-[3_1_380px] bkq-phone:flex-[1_1_100%] ${SHORT_MAX_H}`}
        />
        <section
          aria-label={t("detail.rows")}
          className={`min-w-0 flex-[2_1_300px] border border-bk-line bg-bk-paper bkq-short:flex bkq-short:flex-col ${SHORT_H}`}
        >
          <ul className="bkq-short:min-h-0 bkq-short:flex-1 bkq-short:overflow-y-auto">
            {priced.lines.map((line) => (
              <Row key={line.row.slug} line={line} selected={line.row.slug === openSlug} onOpen={open} onAdd={() => addLines([line])} />
            ))}
          </ul>
          <div className="flex flex-col gap-2 p-3 bkq-short:flex-none bkq-short:gap-1.5 bkq-short:border-t-2 bkq-short:border-bk-ink bkq-short:p-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span>{t("count", { count: priced.count })}</span>
              <b className="text-lg font-extrabold">{fmtMoney(priced.total)}</b>
            </div>
            <button
              type="button"
              className={`${BTN_PRI} ${LG} w-full bkq-short:!h-10`}
              disabled={priced.count === 0}
              onClick={() => addLines(priced.lines)}
            >
              {t("detail.addAll")}
            </button>
            <span className="text-xs text-bk-dim bkq-short:hidden">{t("detail.note")}</span>
          </div>
        </section>
      </div>
    </>
  )
}

interface RowProps {
  line: AmbienteLine<BidkeaPiece>
  selected: boolean
  onOpen: (slug: string) => void
  onAdd: () => void
}

/** One numbered row: the whole row opens the piece, «+» adds its copies; off sale it is dimmed and inert. */
function Row({ line, selected, onOpen, onAdd }: RowProps) {
  const t = useTranslations("bidkea.ambientes.detail")
  const { row, piece, total } = line
  const name = piece?.name ?? row.name
  return (
    <li
      className={`relative flex items-center gap-2.5 border-b border-bk-line px-2.5 py-2 ${selected ? "shadow-[inset_4px_0_0_var(--bk-ink)]" : ""}`}
    >
      {piece ? (
        <button
          type="button"
          className={`absolute inset-0 z-[1] h-full w-full hover:bg-bk-board/40 ${FOCUS}`}
          onClick={() => onOpen(row.slug)}
          aria-label={t("open", { name })}
          aria-current={selected ? "true" : undefined}
        />
      ) : null}
      <span
        className={`inline-flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-extrabold ${
          selected ? "bg-bk-red text-white" : "bg-bk-ink text-bk-paper"
        } ${piece ? "" : "opacity-45"}`}
      >
        {row.n}
      </span>
      <div className={`flex min-w-0 flex-1 flex-col ${piece ? "" : "opacity-60"}`}>
        <b className="font-extrabold">
          {name} {row.qty > 1 ? <span className={MONO}>{t("qty", { count: row.qty })}</span> : null}
        </b>
        <span className="text-[13px] text-bk-dim">{piece?.description ?? row.description}</span>
      </div>
      {piece ? (
        <>
          <b className="whitespace-nowrap font-extrabold">{fmtMoney(total)}</b>
          <button
            type="button"
            className={`relative z-[2] inline-flex h-8 w-8 flex-none items-center justify-center rounded-[3px] border-2 border-bk-ink hover:bg-bk-ink hover:text-bk-paper bkq-phone:h-10 bkq-phone:w-10 ${FOCUS}`}
            onClick={onAdd}
            aria-label={t("add", { name })}
          >
            <BkIcon name="plus" />
          </button>
        </>
      ) : (
        <span className="text-[13px] font-bold text-bk-redink">{t("unavailable")}</span>
      )}
    </li>
  )
}
