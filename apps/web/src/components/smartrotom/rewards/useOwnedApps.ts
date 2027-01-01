import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { rotomAuthedGETOrThrow, rotomAuthedPOSTOrThrow } from "@/services/boffAPI"

export type OwnedApp = {
  id: number
  name: string
  url: string | null
  clave: string | null
  slot: number | null
  installed: number
  essential: boolean
  occupiedSlots?: number[]
}

export function useOwnedApps(uuid: string, enabled = true) {
  const client = useQueryClient()
  const key = ["reward-apps", uuid] as const
  const apps = useQuery({
    enabled,
    queryKey: key,
    queryFn: () => rotomAuthedGETOrThrow<OwnedApp[]>("/recompensas/apps"),
    retry: false,
  })
  const { refetch } = apps
  useEffect(() => {
    if (!enabled) return
    const refresh = () => {
      void refetch()
    }
    window.addEventListener("rotom:apps-changed", refresh)
    return () => window.removeEventListener("rotom:apps-changed", refresh)
  }, [refetch, enabled])

  const busy = useRef(false)
  const change = useMutation({
    retry: false,
    mutationFn: (app: OwnedApp) =>
      rotomAuthedPOSTOrThrow(app.installed ? "/apps/player/remove" : "/apps/player/add", { id: app.id }),
    onSuccess: async (_, app) => {
      await client.cancelQueries({ queryKey: key })
      client.setQueryData<OwnedApp[]>(key, (current) =>
        current?.map((row) => (row.id === app.id ? { ...row, installed: app.installed ? 0 : 1 } : row)),
      )
      window.dispatchEvent(new Event("rotom:apps-changed"))
      await refetch({ cancelRefetch: false })
    },
    onError: async () => {
      window.dispatchEvent(new Event("rotom:apps-changed"))
      await refetch({ cancelRefetch: false })
    },
    onSettled: () => {
      busy.current = false
    },
  })
  function toggle(app: OwnedApp) {
    if (busy.current || (app.installed && app.essential)) return
    busy.current = true
    change.mutate(app)
  }
  return { apps, change, toggle }
}
