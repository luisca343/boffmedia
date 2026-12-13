"use client"

import { useCallback, useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ApiError } from "@/services/boffAPI"
import { useGobMe } from "./useGobMe"

/**
 * A request that never got an answer (fetch threw) as opposed to one the server refused.
 * The http layer wraps every server reply, even a 500, in an ApiError, so anything else is
 * the network.
 */
export function isNetworkError(error: unknown): boolean {
  return error != null && !(error instanceof ApiError)
}

/**
 * Whether the app can reach the server of Teras. Offline is the browser saying so, or the `me`
 * query (the first thing every screen asks for) failing without an answer. Reading stays possible
 * offline; the lock util disables money and filing actions. `retry` refetches whatever is on screen.
 */
export function useGobOnline() {
  const queryClient = useQueryClient()
  const { error } = useGobMe()
  const [browserOnline, setBrowserOnline] = useState(true)

  const retry = useCallback(() => {
    void queryClient.refetchQueries({ type: "active" })
  }, [queryClient])

  useEffect(() => {
    setBrowserOnline(navigator.onLine)
    const goOnline = () => {
      setBrowserOnline(true)
      retry()
    }
    const goOffline = () => setBrowserOnline(false)
    window.addEventListener("online", goOnline)
    window.addEventListener("offline", goOffline)
    return () => {
      window.removeEventListener("online", goOnline)
      window.removeEventListener("offline", goOffline)
    }
  }, [retry])

  return { offline: !browserOnline || isNetworkError(error), retry }
}
