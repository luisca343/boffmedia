"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Button, cx, I, IconButton, LiveTag } from "../ui"
import { isLiveRoom, liveRoomPath } from "./dockGeometry"
import { useTwitchPlayerHost } from "./TwitchPlayerProvider"

/**
 * The MewTwitch mini-player (D-54, B-47): an <aside> after <main>, bottom right of
 * the app area (below the RotomNav, clear of the TwitchBar and the rail). Its
 * picture well is only a hole: the persistent embed host is positioned over it.
 * Every control is a real, named, Tab-reachable button or link; nothing traps
 * focus and nothing animates. A stream that ends while docked shows its status
 * line here, with Cerrar, and no toast.
 */
export function MiniPlayerDock() {
  const t = useTranslations("mewtwitch.dock")
  const tp = useTranslations("mewtwitch.player")
  const tl = useTranslations("mewtwitch.tag")
  const router = useRouter()
  const pathname = usePathname()
  const { item, mode, ended, player, setDockWell, expand, close } = useTwitchPlayerHost()
  if (mode !== "dock" || !item) return null
  const room = liveRoomPath(item.login)

  const back = () => {
    expand()
    if (!isLiveRoom(pathname, item.login)) router.push(room)
  }

  return (
    <aside
      aria-label={t("label")}
      className="fixed bottom-6 right-6 z-30 box-border w-mtw-dock overflow-hidden rounded-mtw border border-mtw-line-2 border-t-mtw-tally border-t-mtw-live bg-mtw-surface mtw-short:bottom-3 mtw-short:right-3 mtw-short:w-mtw-dock-short"
    >
      <div ref={setDockWell} className={cx("aspect-video bg-black", ended && "hidden")} />
      <div
        role="status"
        className={
          ended
            ? "flex aspect-video items-center justify-center px-4 text-center text-mtw-body text-mtw-ink-2"
            : "sr-only"
        }
      >
        {ended ? t("ended") : null}
      </div>
      {/* In the 854x432 game window the two rows below fold into one (tag, name,
          mute, close) and "Volver al directo" goes: the name links to the room,
          which takes the player back to full size, so the dock stays short. */}
      <div className="mtw-short:flex mtw-short:items-center">
        <div className="flex items-center gap-2 px-3 pt-2 mtw-short:min-w-0 mtw-short:flex-1 mtw-short:pr-0 mtw-short:pt-0">
          {!ended && <LiveTag>{tl("live")}</LiveTag>}
          <Link
            href={room}
            className="block min-h-8 min-w-0 flex-1 truncate text-mtw-name leading-8 text-mtw-ink transition-colors hover:text-mtw-pick-soft motion-reduce:transition-none"
          >
            {item.name}
          </Link>
        </div>
        <div className="flex items-center gap-1 px-1 pb-1 mtw-short:pb-0">
          {!ended && (
            <>
              <IconButton
                label={player.muted ? tp("unmute") : tp("mute")}
                onClick={player.toggleMute}
                className="motion-reduce:transition-none"
              >
                {player.muted ? <I.mute size={20} /> : <I.volume size={20} />}
              </IconButton>
              <Button variant="outline" size="sm" onClick={back} className="min-w-0 motion-reduce:transition-none mtw-short:hidden">
                {t("backToLive")}
              </Button>
            </>
          )}
          <span className="flex-1 mtw-short:hidden" />
          <IconButton
            label={t("close")}
            onClick={(e) => {
              // The dock is about to unmount: hand focus to the page instead of letting it fall to <body>.
              const page = e.currentTarget.closest("aside")?.parentElement?.querySelector<HTMLElement>(":scope > main")
              page?.focus({ preventScroll: true })
              close()
            }}
            className="motion-reduce:transition-none"
          >
            <I.x size={20} />
          </IconButton>
        </div>
      </div>
    </aside>
  )
}
