"use client"

import { useMeQuery } from "./queries"

/**
 * The signed-in user's Gobierno identity: who they are, their rank and what each action allows.
 * The server decides all of it (GET gobierno/me); nothing here derives rank from roles.
 * While `me` loads, rank is 0 and every action reads as locked, so nothing lights up early.
 */
export function useGobMe() {
  const query = useMeQuery()
  const me = query.data
  return {
    me,
    uuid: me?.uuid ?? null,
    username: me?.username ?? null,
    rank: me?.rank ?? 0,
    isAdmin: me?.isAdmin ?? false,
    actions: me?.actions ?? {},
    balance: me?.balance ?? 0,
    /** A linked Minecraft account: without it every action needing an identity is locked. */
    hasIdentity: Boolean(me?.uuid),
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}
