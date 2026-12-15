"use client"

import { useMemo, type ReactNode } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { toast } from "@/components/smartrotom/behavior/toast"
import { BkEmpty, CatalogueNoResults, CatalogueSkeleton } from "../_components/CatalogueStates"
import { BTN_PRI, GRID, H1, HEAD, HEAD_P } from "../_components/classes"
import { PieceCard } from "../_components/PieceCard"
import { BIDKEA_BASE, useSearchQuery } from "../_components/TopBar"
import type { BidkeaPiece } from "../_hooks/apiTypes"
import { useBidkeaAccount, useCatalogue, useEditionMap, useGuardados } from "../_hooks/queries"
import { useCesta } from "../_hooks/useCesta"
import { usePieceParam } from "../_hooks/usePieceParam"
import { searchPieces } from "../_utils/search"

/**
 * Guardados: the pieces the player marked with the heart, newest first, as the same cards with
 * today's prices. No room chips or sort; the top-bar search still filters. A saved piece taken off
 * sale stays, dimmed, with «Ya no está a la venta» and its heart to remove it (RF-48, RF-49).
 */
export default function GuardadosPage() {
  const t = useTranslations("bidkea.guardados")
  const tPieza = useTranslations("bidkea.pieza")
  const account = useBidkeaAccount()
  const guardados = useGuardados()
  const editions = useEditionMap()
  const catalogue = useCatalogue()
  const cesta = useCesta()
  const [query, setQuery] = useSearchQuery()
  const { slug: openSlug, open } = usePieceParam(catalogue.data)

  const list = guardados.list
  const shown = useMemo(() => searchPieces(list ?? [], query), [list, query])
  const qtyBySlug = useMemo(() => new Map(cesta.lines.map((line) => [line.slug, line.qty])), [cesta.lines])

  const add = (piece: BidkeaPiece) => {
    cesta.add(piece.slug, 1)
    toast(tPieza("added", { name: piece.name }), "success")
  }
  const toCatalogue = (
    <Link href={BIDKEA_BASE} className={BTN_PRI}>
      {t("empty.cta")}
    </Link>
  )

  let body: ReactNode
  if (account.state === "signedOut" || account.state === "unlinked")
    body = <BkEmpty title={t("account.title")} body={t(`account.${account.state}`)} action={toCatalogue} />
  else if (account.state === "loading" || guardados.isPending) body = <CatalogueSkeleton />
  else if (guardados.isError)
    body = (
      <BkEmpty
        alert
        title={t("error.title")}
        body={t("error.body")}
        action={
          <button type="button" className={BTN_PRI} onClick={guardados.refetch}>
            {t("error.retry")}
          </button>
        }
      />
    )
  else if (!list || list.length === 0) body = <BkEmpty title={t("empty.title")} body={t("empty.body")} action={toCatalogue} />
  else if (shown.length === 0) body = <CatalogueNoResults query={query.trim()} onClear={() => setQuery("")} />
  else
    body = (
      <div className={GRID}>
        {shown.map((piece) => (
          <PieceCard
            key={piece.slug}
            piece={piece}
            edition={editions.get(piece.slug)}
            inCesta={qtyBySlug.get(piece.slug) ?? 0}
            selected={piece.slug === openSlug}
            onOpen={open}
            onAdd={add}
            saved
            onToggleSave={guardados.toggle}
            unavailable={!piece.active}
          />
        ))}
      </div>
    )

  return (
    <>
      <div className={HEAD}>
        <h1 className={H1}>{t("title")}</h1>
        <p className={HEAD_P}>{t("intro")}</p>
      </div>
      {body}
    </>
  )
}
