"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Skeleton, LoadError } from "../../_components/boletin"
import { AccessReserved } from "../../_components/shell/AccessReserved"
import { useGobMe } from "../../_hooks/useGobMe"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"

/**
 * Administración is for WINGULL2_ADMIN / BOFF_ADMIN. `me.isAdmin` comes from the server, and nothing under
 * /admin renders (so no Administración query mounts) until `me` has answered and said the caller may be here.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { isLoading, isError, isAdmin, refetch } = useGobMe()
  if (isLoading) return <Skeleton />
  if (isError) return <LoadError onRetry={() => void refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
  if (!isAdmin) return <AccessReserved area="administracion" />
  return <>{children}</>
}
