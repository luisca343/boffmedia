"use client"

import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { I, IconButton } from "../ui"
import { TwitchRail } from "./TwitchRail"

/**
 * The rail as a drawer under 768 px (D-32). ModalShell brings the portal, Escape,
 * the focus trap and returning focus to the menu button; the slide-in is
 * motion-safe only. The scope class keeps the tokens in the portal.
 */
export function RailDrawer({ onClose }: { onClose: () => void }) {
  const t = useTranslations("mewtwitch.shell")
  return (
    <ModalShell
      onClose={onClose}
      label={t("sections")}
      scope="mtw-app"
      scrimClassName="z-50 bg-black/60"
      className="absolute inset-y-0 left-0 w-mtw-rail max-w-[85vw] overflow-y-auto border-r border-mtw-line bg-mtw-surface text-mtw-ink motion-safe:animate-in motion-safe:slide-in-from-left motion-safe:duration-150"
    >
      <div className="absolute right-2 top-3 z-10">
        <IconButton label={t("closeSections")} onClick={onClose}>
          <I.x size={20} />
        </IconButton>
      </div>
      <TwitchRail variant="drawer" onNavigate={onClose} />
    </ModalShell>
  )
}
