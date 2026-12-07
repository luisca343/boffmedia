"use client"

import { useTranslations } from "next-intl"
import { useApiError } from "@/hooks/useApiError"
import { useFollow, useFollows, useUnfollow } from "@/components/smartrotom/behavior/media/libraryQueries"
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus"
import { Button } from "./Button"
import { useSignInGate } from "./SignInPrompt"

/**
 * Follow toggle for a Twitch channel (D-48), outline 36. Off it says "Seguir en
 * MewTwitch" until the player follows anything on Twitch, then "Seguir"; on it
 * is the violet-outline "Siguiendo". `aria-pressed` carries the state. Without a
 * player the press opens the sign-in dialog. Optimistic; a failure is a toast.
 * The follow starts with its alert on (the API's default for Twitch).
 */
export function FollowButton({ channelId, className }: { channelId: string; className?: string }) {
  const t = useTranslations("mewtwitch.library")
  const errorText = useApiError()
  const gate = useSignInGate()
  const follows = useFollows("twitch")
  const follow = useFollow()
  const unfollow = useUnfollow()

  const following = follows.data?.some((f) => f.channelId === channelId) ?? false
  const label = following ? t("following") : (follows.data?.length ?? 0) > 0 ? t("follow") : t("followIn")
  const loading = gate.isPlayer && follows.isPending

  const toggle = () =>
    gate.run(() => {
      const vars = { provider: "twitch" as const, channelId }
      const options = { onError: (error: unknown) => showToast({ message: errorText(error, t("followError")) }) }
      if (following) unfollow.mutate(vars, options)
      else follow.mutate(vars, options)
    })

  return (
    <>
      <Button
        size="sm"
        variant={following ? "on" : "outline"}
        aria-pressed={following}
        aria-busy={loading || undefined}
        disabled={loading}
        onClick={toggle}
        className={className}
      >
        {label}
      </Button>
      {gate.dialog}
    </>
  )
}
