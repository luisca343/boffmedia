"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { AccountsDto } from "@boffmedia/shared"
import { rotomAuthedGETOrThrow, rotomAuthedPUTOrThrow } from "@/services/boffAPI"
import { mediaKeys } from "./mediaKeys"
import { mediaQueryOptions } from "./regionState"
import { useMediaIdentity } from "./useMediaIdentity"

/**
 * Link state of the caller (Twitch, Google, wall consent, chat). Works for an
 * account and for a player (D-41); a signed-out visitor never calls it.
 * `data` carries no tokens: the API sends only flags and the Twitch login.
 */
export function useAccounts() {
  const { userId } = useMediaIdentity()
  return useQuery({
    queryKey: mediaKeys.accounts(userId),
    queryFn: () => rotomAuthedGETOrThrow<AccountsDto>("/media/me/accounts"),
    enabled: userId !== null,
    ...mediaQueryOptions,
    staleTime: 60_000,
  })
}

/**
 * Show or hide the caller on the MewTwitch wall. Optimistic on the accounts
 * query with an exact rollback (the PUT is idempotent). The API answers with the
 * full accounts row, which becomes the query data; 409 MEDIA_TWITCH_NOT_LINKED
 * arrives as the thrown error for the caller to word. `server` rides in the body
 * through the rotom client.
 */
export function useSetWallConsent() {
  const qc = useQueryClient()
  const { userId } = useMediaIdentity()
  const key = mediaKeys.accounts(userId)
  return useMutation({
    mutationFn: (enabled: boolean) => rotomAuthedPUTOrThrow<AccountsDto>("/media/me/wall-consent", { enabled }),
    onMutate: async (enabled) => {
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<AccountsDto>(key)
      if (previous) qc.setQueryData<AccountsDto>(key, { ...previous, twitch: { ...previous.twitch, wallConsent: enabled } })
      return { previous }
    },
    onError: (_error, _enabled, ctx) => {
      qc.setQueryData(key, ctx?.previous)
    },
    onSuccess: (accounts) => {
      qc.setQueryData(key, accounts)
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: mediaKeys.creators() })
      void qc.invalidateQueries({ queryKey: mediaKeys.wall() })
    },
  })
}
