"use client"

import { useMemo, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { toast } from "@/components/smartrotom/behavior/toast"
import {
  CatalogueEmptyStore,
  CatalogueError,
  CatalogueNoResults,
  CatalogueSkeleton,
} from "./_components/CatalogueStates"
import { CatalogueToolbar } from "./_components/CatalogueToolbar"
import { GRID } from "./_components/classes"
import { FeaturedAmbiente } from "./_components/FeaturedAmbiente"
import { MudanzaNote } from "./_components/MudanzaNote"
import { PieceCard } from "./_components/PieceCard"
import { useSearchQuery } from "./_components/TopBar"
import type { BidkeaPiece } from "./_hooks/apiTypes"
import { useCatalogue, useEditionMap, useGuardados } from "./_hooks/queries"
import { useCesta } from "./_hooks/useCesta"
import { usePieceParam } from "./_hooks/usePieceParam"
import { DEFAULT_SORT, ROOM_ALL, filterByRoom, roomChips, sortPieces, type RoomFilter, type SortId } from "./_utils/rooms"
import { searchPieces } from "./_utils/search"

/**
 * Catálogo: the featured ambiente (full grid only), then the furniture on sale as a grid of stills
 * in catalogue order, filtered by estancia and the top-bar search (`?q=`), sorted client-side. A card opens the piece panel (`?pieza=`), its «+»
 * adds one to the cesta. Loading, failure, an empty store and no results each have their own
 * block (RF-03..RF-10).
 */
export default function CatalogoPage() {
  const t = useTranslations("bidkea")
  const catalogue = useCatalogue()
  const cesta = useCesta()
  const guardados = useGuardados()
  const editions = useEditionMap()
  const [query, setQuery] = useSearchQuery()
  const { slug: openSlug, open } = usePieceParam(catalogue.data)
  const [room, setRoom] = useState<RoomFilter>(ROOM_ALL)
  const [sort, setSort] = useState<SortId>(DEFAULT_SORT)

  const pieces = catalogue.data
  const rooms = useMemo(() => roomChips(pieces ?? []), [pieces])
  // A room that lost its last piece since it was picked reads as «Todo».
  const activeRoom = rooms.includes(room) ? room : ROOM_ALL
  const shown = useMemo(
    () => sortPieces(filterByRoom(searchPieces(pieces ?? [], query), activeRoom), sort),
    [pieces, query, activeRoom, sort],
  )
  const qtyBySlug = useMemo(() => new Map(cesta.lines.map((line) => [line.slug, line.qty])), [cesta.lines])

  const add = (piece: BidkeaPiece) => {
    cesta.add(piece.slug, 1)
    toast(t("pieza.added", { name: piece.name }), "success")
  }
  const clearFilters = () => {
    setRoom(ROOM_ALL)
    setQuery("")
  }

  let body: ReactNode
  if (catalogue.isPending) body = <CatalogueSkeleton />
  else if (catalogue.isError) body = <CatalogueError onRetry={() => void catalogue.refetch()} />
  else if (!pieces || pieces.length === 0) body = <CatalogueEmptyStore />
  else
    body = (
      <>
        <FeaturedAmbiente hidden={query.trim() !== "" || activeRoom !== ROOM_ALL} />
        <MudanzaNote searching={query.trim() !== ""} />
        <CatalogueToolbar rooms={rooms} room={activeRoom} onRoom={setRoom} sort={sort} onSort={setSort} count={shown.length} />
        {shown.length === 0 ? (
          <CatalogueNoResults query={query.trim()} onClear={clearFilters} />
        ) : (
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
                saved={guardados.isSaved(piece.slug)}
                onToggleSave={guardados.enabled ? guardados.toggle : undefined}
              />
            ))}
          </div>
        )}
      </>
    )

  return (
    <>
      <h1 className="bk-vh">{t("catalogo.title")}</h1>
      {body}
    </>
  )
}
