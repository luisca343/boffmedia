"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Skeleton, LoadError } from "../../_components/boletin"
import { AccessReserved } from "../../_components/shell/AccessReserved"
import { useGobMe } from "../../_hooks/useGobMe"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"

/**
 * Despacho is for rank >= 1. The rank comes from `me`, and nothing under /despacho renders (so no
 * Despacho query mounts) until `me` has answered and said the caller may be here.
 */
export default function DespachoLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { isLoading, isError, rank, refetch } = useGobMe()
  if (isLoading) return <Skeleton />
  if (isError) return <LoadError onRetry={() => void refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
  if (rank < 1) return <AccessReserved area="despacho" />
  return <>{children}</>
}
