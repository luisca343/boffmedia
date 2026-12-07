"use client"

import { FollowButton, SaveToggle } from "../../_components/ui"

/**
 * The channel row's actions on the watch page (Tube-Watch F3): Seguir, Me gusta
 * and Ver más tarde. Each one raises its own confirmation toast with Deshacer;
 * without a player a press opens the sign-in dialog.
 */
export function WatchActions({ videoId, channelId }: { videoId: string; channelId: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FollowButton channelId={channelId} />
      <SaveToggle videoId={videoId} kind="liked" />
      <SaveToggle videoId={videoId} kind="later" />
    </div>
  )
}
