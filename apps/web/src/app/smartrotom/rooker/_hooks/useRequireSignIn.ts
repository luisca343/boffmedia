"use client"

import { useCallback } from "react"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { toast } from "../_components/ui"
import { useRookerUuid } from "./queries"

/** Sends the reader through the website sign-in and brings them back to this very page. */
export function signInHere() {
  void signIn("boffmedia", { callbackUrl: window.location.href })
}

export type GuestAction =
  | "post"
  | "reply"
  | "react"
  | "retrino"
  | "save"
  | "follow"
  | "report"
  | "mute"
  | "block"
  | "vote"

/**
 * What a guest gets when they reach for a control that needs an account: a toast that
 * says which action it was, with the one button that fixes it. Read-only browsing never
 * triggers it. Returns `true` when the reader is signed in and the action may go on.
 */
export function useRequireSignIn() {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  return useCallback(
    (action: GuestAction): boolean => {
      if (uuid) return true
      toast(t(`toast.signIn.${action}`), "info", 4200, {
        action: { label: t("nav.signIn"), onAction: signInHere },
      })
      return false
    },
    [uuid, t],
  )
}
