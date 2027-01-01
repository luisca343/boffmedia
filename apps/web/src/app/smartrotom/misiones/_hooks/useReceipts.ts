"use client"

import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { rotomAuthedGETOrThrow } from "@/services/boffAPI"

export type Parcel = { tipo: "objeto"; nombre: string; cantidad: number } & (
  | { estado: "pendiente"; id: number }
  | { estado: "entregando" }
  | { estado: "recogido"; fecha: number }
)
type Extra =
  | Parcel
  | { tipo: "titulo"; nombre: string; previo: boolean }
  | { tipo: "dinero"; cantidad: number }
  | { tipo: "revision" }
export type Receipt = { ref: string; fecha: number; lineas: Extra[] }

export function useReceipts() {
  const uuid = useRotomUuid()
  const query = useQuery({
    queryKey: ["reward-receipts", uuid],
    enabled: !!uuid,
    queryFn: () => rotomAuthedGETOrThrow<Receipt[]>("/recompensas/recibos"),
    retry: false,
    staleTime: 5000,
    refetchInterval: (q) =>
      q.state.data?.some((r) => r.lineas.some((p) => p.tipo === "objeto" && p.estado === "entregando")) ? 5000 : false,
  })
  const { refetch } = query
  useEffect(() => {
    if (!uuid) return
    const refresh = () => void refetch({ cancelRefetch: false })
    window.addEventListener("rotom:receipts-changed", refresh)
    return () => window.removeEventListener("rotom:receipts-changed", refresh)
  }, [refetch, uuid])
  return { ...query, uuid }
}
