"use client"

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
export function useForumCategory(slug: string) {
  const { data, error, isLoading, refetch } = useSessionQuery({
    queryKey: forumKeys.category(slug) as any,
    queryFn: () => orThrow(ForumService.getCategory(slug)),
    enabled: Boolean(slug),
  })

  return {
    category: data,
    error: queryErrorText(error),
    /** 404 — no such category; any other error is a failed fetch. */
    notFound: error instanceof ApiError && error.statusCode === 404,
    isLoading,
    refetch,
  }
}
