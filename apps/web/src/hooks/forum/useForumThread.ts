"use client"

import { useRef } from "react"
import { orThrow } from "@/services/boffAPI"
import { ForumService } from "@/services/api/boffmedia/forumService"
import { queryErrorText } from "@/lib/query/errorText"
import { ApiError } from "@/services/http/core"
import { forumKeys } from "./keys"
import { useSessionQuery } from "@/lib/hooks/useSessionQuery"

/**
 * 401s are handled centrally: if session is expired, the dialog appears and
 * user can re-authenticate. Pending 2FA 401s are silently ignored.
 */
export function useForumThread(id: number) {
  // Only the first load of a thread on this mount counts a view. Every later
  // fetch — explicit refetch after a vote/pin/lock/solve/reply/delete, cache
  // invalidation, window refocus — reads with `noView`.
  const counted = useRef<number | null>(null)
  const { data, error, isLoading, refetch } = useSessionQuery({
    queryKey: forumKeys.thread(id) as any,
    queryFn: () => {
      const noView = counted.current === id
      counted.current = id
      return orThrow(ForumService.getThread(id, { noView }))
    },
    enabled: Number.isFinite(id) && id > 0,
  })

  return {
    thread: data,
    error: queryErrorText(error),
    /** 404 — the thread is gone or hidden; any other error is a failed fetch. */
    notFound: error instanceof ApiError && error.statusCode === 404,
    isLoading,
    refetch,
  }
}
