"use client"

import { useTranslations } from "next-intl"
import { useApiError } from "@/hooks/useApiError"
import { useFollows, useUnfollow } from "@/components/smartrotom/behavior/media/libraryQueries"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { RegionPanel } from "../../_components/RegionPanel"
import { Avatar, Button, SectionHeader, SignInPrompt, Skeleton, StatePanel } from "../../_components/ui"
import { useServerChannelIds } from "../../_hooks/queries"
import { useChannelAvatars } from "../../_hooks/useYoutube"
import { MEWTUBE_BASE, channelAvatarOf } from "../../_utils/youtube"
import Link from "next/link"

const PREVIEW = 5

/**
 * Siguiendo: the YouTube channels the player follows, newest follow first, with
 * where each one comes from in words ("Servidor" for a channel on the server's
 * rails, "YouTube" otherwise). Twitch follows live in MewTwitch. Anyone without
 * a player sees the sign-in prompt. `preview` is the Resumen column.
 */
export function FollowingSection({ preview }: { preview?: boolean }) {
  const t = useTranslations("mewtube.library")
  const errorText = useApiError()
  const online = useOnline()
  const identity = useMediaIdentity()
  const follows = useFollows("youtube")
  const unfollow = useUnfollow()
  const serverChannels = useServerChannelIds()

  const all = follows.data ?? []
  const rows = preview ? all.slice(0, PREVIEW) : all
  const channels = useChannelAvatars(rows.map((f) => f.channelId))
  const heading = (
    <SectionHeader
      title={t("following")}
      linkLabel={preview && identity.kind === "player" && all.length > 0 ? t("seeAll") : undefined}
      linkHref={`${MEWTUBE_BASE}/library?tab=following`}
    />
  )

  if (identity.kind !== "player") {
    return (
      <section aria-label={t("following")} className="flex flex-col gap-4">
        {heading}
        <SignInPrompt kind={identity.kind} compact />
      </section>
    )
  }

  const state = toRegionState(follows, all.length === 0, online)
  return (
    <section aria-label={t("following")} className="flex flex-col gap-1">
      {heading}
      {state.kind === "loading" && (
        <div role="status" aria-busy="true" aria-label={t("loadingFollows")} className="flex flex-col pt-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-16 items-center gap-3 border-t border-mtb-line">
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-3.5 w-1/3" />
            </div>
          ))}
        </div>
      )}
      {(state.kind === "error" || state.kind === "offline") && (
        <div className="pt-3">
          <RegionPanel state={state} />
        </div>
      )}
      {state.kind === "empty" &&
        (preview ? (
          <p className="m-0 pt-3 text-mtb-body text-mtb-ink-2">{t("followingEmptyBody")}</p>
        ) : (
          <div className="pt-3">
            <StatePanel
              kind="empty"
              title={t("followingEmptyTitle")}
              body={t("followingEmptyBody")}
              actions={
                <Button variant="accent" href={MEWTUBE_BASE}>
                  {t("goHome")}
                </Button>
              }
            />
          </div>
        ))}
      {state.kind === "ready" && (
        <ul className="m-0 flex list-none flex-col p-0 pt-3">
          {rows.map((f) => {
            const channel = channels.data?.[f.channelId]
            const name = channel?.snippet.title ?? t("channelUnknown")
            return (
              <li key={f.channelId} className="flex min-h-16 items-center gap-3 border-t border-mtb-line py-2">
                <Link href={`${MEWTUBE_BASE}/channel/${f.channelId}`} className="group flex min-w-0 flex-1 items-center gap-3">
                  <Avatar kind="external" size={40} src={channel ? channelAvatarOf(channel) : undefined} name={name} decorative />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-mtb text-mtb-card text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
                      {name}
                    </span>
                    <span className="text-mtb-small text-mtb-ink-3">
                      {serverChannels.data?.has(f.channelId) ? t("sourceServer") : t("sourceYoutube")}
                    </span>
                  </span>
                </Link>
                <Button
                  variant="quiet"
                  aria-label={t("unfollowLabel", { name })}
                  onClick={() =>
                    unfollow.mutate(
                      { provider: "youtube", channelId: f.channelId },
                      { onError: (error) => showToast({ message: errorText(error, t("followError")) }) },
                    )
                  }
                >
                  {t("unfollow")}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
