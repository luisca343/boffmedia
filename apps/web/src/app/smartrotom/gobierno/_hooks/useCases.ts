"use client"

import { useMemo } from "react"
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import type { Apelacion, Aviso, Buscado, Denuncia, Expediente, Multa, Paged, Subasta } from "../_types"
import { toCases } from "../_utils/cases"
import {
  mapPaged,
  normalizeApelacion,
  normalizeAviso,
  normalizeBuscado,
  normalizeDenuncia,
  normalizeExpediente,
  normalizeMulta,
  normalizeSubasta,
} from "../_utils/personRef"
import { gobKeys } from "./queries"
import { useGobMe } from "./useGobMe"

/** Rows asked of the server per kind and per request; «Cargar más» asks for the next page of each kind. */
const PAGE = 100
const key = (name: string) => [...gobKeys.cases, name, { pageSize: PAGE }] as const

/** One kind's list, page by page through the endpoint's own `page`/`pageSize` params. */
function useKind<Raw, T>(name: string, enabled: boolean, fetchPage: (q: { page: number; pageSize: number }) => Promise<unknown>, normalize: (page: Paged<Raw>) => Paged<T>) {
  return useInfiniteQuery<Paged<T>, Error, InfiniteData<Paged<T>, number>, ReturnType<typeof key>, number>({
    queryKey: key(name),
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchPage({ page: pageParam, pageSize: PAGE }).then((d) => normalize(d as Paged<Raw>)),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
  })
}

const rows = <T,>(data: InfiniteData<Paged<T>, number> | undefined): T[] | undefined => data?.pages.flatMap((p) => p.items)

/**
 * Every record an officer can work, from the existing list endpoints (no union endpoint), as one
 * flattened case list. Only runs for rank >= 1: below that the staff reads are refused and
 * Despacho shows «Acceso reservado» instead, so no request is made. Each kind loads 100 rows a
 * request and `loadMore` fetches the next page, so nothing past the first page is silently hidden. All seven keys sit under
 * `gobKeys.cases`, so one invalidation (a socket event, an officer mutation) refetches the lot.
 */
export function useCases() {
  const { rank } = useGobMe()
  const queryClient = useQueryClient()
  const enabled = rank >= 1

  const denuncias = useKind<Denuncia, Denuncia>("denuncias", enabled, GobiernoService.denuncias, (d) => mapPaged(d, normalizeDenuncia))
  const multas = useKind<Multa, Multa>("multas", enabled, GobiernoService.multas, (d) => mapPaged(d, normalizeMulta))
  const apelaciones = useKind<Apelacion, Apelacion>("apelaciones", enabled, GobiernoService.apelaciones, (d) => mapPaged(d, normalizeApelacion))
  const subastas = useKind<Subasta, Subasta>("subastas", enabled, GobiernoService.subastas, (d) => mapPaged(d, normalizeSubasta))
  const buscados = useKind<Buscado, Buscado>("buscados", enabled, GobiernoService.buscados, (d) => mapPaged(d, normalizeBuscado))
  const avisos = useKind<Aviso, Aviso>("avisos", enabled, GobiernoService.avisos, (d) => mapPaged(d, normalizeAviso))
  const expedientes = useKind<Expediente, Expediente>("expedientes", enabled, GobiernoService.expedientes, (d) => mapPaged(d, normalizeExpediente))
  const results = [denuncias, multas, apelaciones, subastas, buscados, avisos, expedientes]

  const cases = useMemo(
    () =>
      toCases({
        denuncias: rows(denuncias.data),
        multas: rows(multas.data),
        apelaciones: rows(apelaciones.data),
        subastas: rows(subastas.data),
        buscados: rows(buscados.data),
        avisos: rows(avisos.data),
        expedientes: rows(expedientes.data),
      }),
    [denuncias.data, multas.data, apelaciones.data, subastas.data, buscados.data, avisos.data, expedientes.data],
  )

  return {
    cases,
    enabled,
    isLoading: enabled && results.some((r) => r.isLoading),
    /** Any list failing is a failure of the whole view: a Bandeja missing one kind is a lie. */
    isError: enabled && results.some((r) => r.isError),
    refetch: () => queryClient.invalidateQueries({ queryKey: gobKeys.cases }),
    /** The server holds more records of some kind than the pages loaded so far. */
    hasMore: enabled && results.some((r) => r.hasNextPage),
    isLoadingMore: results.some((r) => r.isFetchingNextPage),
    /** Ask the next page of every kind that has one. */
    loadMore: () => {
      for (const r of results) if (r.hasNextPage && !r.isFetchingNextPage) void r.fetchNextPage()
    },
  }
}
