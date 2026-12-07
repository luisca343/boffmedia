"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { MEWTUBE_BASE, formatClock } from "../../_utils/youtube"
import { I, IconButton } from "../ui"
import { useTubePlayer } from "./TubePlayerProvider"

/**
 * The control row under the docked video (Tube-Library, Fase 4): title as a
 * link back to the watch page, m:ss / h:mm:ss, Pausa, Volver al reproductor
 * and Cerrar. An aside after <main>; the video itself is the host above it.
 * No focus trap and no motion: it appears and disappears.
 */
export function MiniPlayerDock() {
  const t = useTranslations("mewtube.dock")
  const { item, mode, player, slotEl, expand, close } = useTubePlayer()
  const router = useRouter()
  const pathname = usePathname()
  if (mode !== "docked" || !item) return null

  const href = `${MEWTUBE_BASE}/video/${item.id}`
  const onWatchPage = pathname === href
  const back = () => {
    // On the watch page the slot is already there: the same player expands in place. Elsewhere the page re-registers it.
    if (onWatchPage && slotEl) expand()
    else router.push(href)
  }
  const fraction = player.duration > 0 ? Math.min(1, Math.max(0, player.time / player.duration)) : 0

  return (
    <aside
      aria-label={t("region")}
      className="absolute bottom-6 right-6 z-30 box-border flex h-16 w-mtb-dock items-center gap-1 rounded-b-[16px] bg-mtb-raised pl-3.5 pr-2 shadow-mtb-dock mtb-short:w-mtb-dock-short"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-white/[0.25]">
        <span style={{ width: `${fraction * 100}%` }} className="block h-1 bg-mtb-accent" />
      </span>
      <Link href={href} className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm">
        <span className="truncate font-mtb text-[13px] font-semibold text-mtb-ink">{item.title}</span>
        <span className="text-mtb-meta tabular-nums text-mtb-ink-2">
          {formatClock(player.time)} / {formatClock(player.duration)}
        </span>
      </Link>
      <IconButton label={player.playing ? t("pause") : t("play")} onClick={player.toggle}>
        {player.playing ? <I.pause size={20} /> : <I.play size={20} />}
      </IconButton>
      <IconButton label={t("back")} onClick={back}>
        <I.expand size={20} />
      </IconButton>
      <IconButton
        label={t("close")}
        onClick={(e) => {
          // The dock is about to unmount: hand focus to the page instead of letting it fall to <body>.
          const page = e.currentTarget.closest("aside")?.parentElement?.querySelector<HTMLElement>(":scope > main")
          page?.focus({ preventScroll: true })
          close()
        }}
      >
        <I.x size={18} />
      </IconButton>
    </aside>
  )
}
