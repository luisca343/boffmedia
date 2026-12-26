"use client"

import { useCallback } from "react"
import { useTranslations } from "next-intl"
import { currentRole } from "@boffmedia/shared/roles"

/**
 * Account roles arrive as machine keys (`BOFF_ADMIN`) or, from the forum's
 * author projection, as the API's fixed Spanish label (`Miembro`). This turns
 * either into the reader's language; an unknown role falls back to a generic
 * label rather than leaking the raw key.
 */
const ALIASES: Record<string, string> = { Miembro: "MEMBER", member: "MEMBER" }

export function useRoleLabel() {
  const t = useTranslations("common.roles")
  return useCallback(
    (role: string | null | undefined): string => {
      const key = role ? ALIASES[role] ?? currentRole(role) : "MEMBER"
      return t.has(key) ? t(key) : t("other")
    },
    [t],
  )
}
