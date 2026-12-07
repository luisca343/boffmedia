"use client"

import { useBoffSession } from "@/services/useBoffSession"

/**
 * Who is looking (plan D-41).
 * - `signed-out`: no session. Player controls still render and open the sign-in prompt.
 * - `account`: a Boffmedia session without a SmartRotom uuid, so the API has no player to act for.
 * - `player`: a session with a SmartRotom uuid. Player routes are queried only for this kind.
 */
export type MediaIdentity =
  | { kind: "signed-out"; uuid: null; userId: null; isRotomAdmin: false }
  | { kind: "account"; uuid: null; userId: string; isRotomAdmin: boolean }
  | { kind: "player"; uuid: string; userId: string; isRotomAdmin: boolean }

const SIGNED_OUT: MediaIdentity = { kind: "signed-out", uuid: null, userId: null, isRotomAdmin: false }

export function useMediaIdentity(): MediaIdentity {
  const { session, status, isRotomAdmin } = useBoffSession()
  const userId = status === "authenticated" ? (session?.user?.id ?? null) : null
  if (!userId) return SIGNED_OUT
  const uuid = session?.user?.smartRotomUser?.uuid ?? null
  const admin = isRotomAdmin()
  return uuid ? { kind: "player", uuid, userId, isRotomAdmin: admin } : { kind: "account", uuid: null, userId, isRotomAdmin: admin }
}
