"use client"

import { useTranslations } from "next-intl"
import { PresenceBadge } from "@/components/smartrotom/PresenceBadge"
import { Avatar, Button, Verified } from "./ui"
import { useFollow, useRookerUuid } from "../_hooks/queries"
import { usePane } from "../_hooks/usePane"
import { useRequireSignIn } from "../_hooks/useRequireSignIn"
import type { RookerSuggestion } from "../_types"

/**
 * A trainer in a list: pressing the row opens their profile in the reading pane. The
 * follow button tells the truth wherever the list knows the reader's state: suggestions are
 * people the reader does not follow (the default), and search results and the follow lists
 * pass `isFollowing` from the server's viewer flag. `showFollow={false}` hides it.
 *
 * The button flips to an outline "Siguiendo" that turns red on hover — Twitter's
 * unfollow affordance, and the reason `follow`/`following` are two Button intents
 * rather than one with a boolean.
 */
export function FollowRow({
  user,
  isFollowing = false,
  showFollow = true,
  status,
}: {
  user: RookerSuggestion
  isFollowing?: boolean
  showFollow?: boolean
  /** «Jugando ahora»: the player's connection, drawn beside the handle. */
  status?: "online" | "ingame"
}) {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const follow = useFollow()
  const requireSignIn = useRequireSignIn()
  const { open } = usePane()
  const isMe = uuid === user.uuid

  return (
    <div className="flex items-center gap-3 px-rk-x py-2.5 transition-colors hover:bg-rk-elevated">
      <Avatar user={user} size={42} />

      <button
        type="button"
        onClick={() => open({ kind: "profile", handle: user.handle })}
        className="min-w-0 flex-1 text-left"
      >
        <div className="flex items-center gap-1">
          <span className="truncate text-[0.9375rem] font-bold text-rk-fg hover:underline">
            {user.displayName || user.username}
          </span>
          {user.isVerified && <Verified size={13} />}
        </div>
        <div className="flex items-center gap-1.5 text-[0.8125rem] text-rk-fg-muted">
          <span className="truncate">@{user.handle}</span>
          {status && <PresenceBadge status={status} className="flex-none" />}
        </div>
      </button>

      {showFollow && !isMe && (
        <Button
          variant={isFollowing ? "following" : "follow"}
          onClick={() => requireSignIn("follow") && follow.mutate(user.uuid)}
          disabled={follow.isPending}
          size="sm"
          className="flex-none"
        >
          {isFollowing ? t("common.follow.following") : t("common.follow.follow")}
        </Button>
      )}
    </div>
  )
}
