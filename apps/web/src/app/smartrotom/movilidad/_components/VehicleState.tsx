"use client"

import type { ComponentProps } from "react"
import { useTranslations } from "next-intl"
import type { FleetEntry, FleetState } from "@/app/smartrotom/garaje/_types/fleet"
import { MbState } from "./icons"

const LOOK: Record<FleetState, Pick<ComponentProps<typeof MbState>, "icon" | "tone">> = {
  driving: { icon: "go", tone: "ok" },
  live: { icon: "pin", tone: "ok" },
  lastSeen: { icon: "clock", tone: "care" },
  stored: { icon: "parking", tone: "calm" },
  leaving: { icon: "clock", tone: "care" },
  review: { icon: "warn", tone: "stop" },
  lost: { icon: "warn", tone: "stop" },
  borrowed: { icon: "key", tone: "ok" },
}

/** Where the vehicle is. With the truck on its way that is the news, wherever the vehicle was. */
export function VehicleState({ entry, towed }: { entry: FleetEntry; towed: boolean }) {
  const t = useTranslations("garaje")
  return towed ? (
    <MbState icon="tow" tone="care">
      {t("action.towActive")}
    </MbState>
  ) : (
    <MbState {...LOOK[entry.state]}>{t(`state.${entry.state}`)}</MbState>
  )
}
