"use client"

import { useTranslations } from "next-intl"
import { useApiError } from "@/hooks/useApiError"
import { useFollow, useFollows, useUnfollow } from "@/components/smartrotom/behavior/media/libraryQueries"
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus"
import { Button } from "./Button"
import { useSignInGate } from "./SignInPrompt"

/**
 * Follow toggle for a YouTube channel (D-48). Off it says "Seguir en MewTube"
 * until the player follows anything on MewTube, then "Seguir"; on it is the
 * accent-outline "Siguiendo". `aria-pressed` carries the state. Without a
 * player the press opens the sign-in dialog. The write is optimistic and a
 * failure comes back as a toast in words.
 */
export function FollowButton({ channelId, className }: { channelId: string; className?: string }) {
  const t = useTranslations("mewtube.library")
  const errorText = useApiError()
  const gate = useSignInGate()
  const follows = useFollows("youtube")
  const follow = useFollow()
  const unfollow = useUnfollow()

  const following = follows.data?.some((f) => f.channelId === channelId) ?? false
  const label = following ? t("following") : (follows.data?.length ?? 0) > 0 ? t("follow") : t("followIn")
  const loading = gate.isPlayer && follows.isPending

  const toggle = () =>
    gate.run(() => {
      const vars = { provider: "youtube" as const, channelId }
      const options = { onError: (error: unknown) => showToast({ message: errorText(error, t("followError")) }) }
      if (following) unfollow.mutate(vars, options)
      else follow.mutate(vars, options)
    })

  return (
    <>
      <Button
        variant={following ? "on" : "soft"}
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
