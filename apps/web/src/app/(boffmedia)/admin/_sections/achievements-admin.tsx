"use client"

import { useTranslations } from "next-intl"
import { StatusTag, type Tone } from "@boffmedia/ui"
import { AdminCrud } from "../_components/ui/av-crud"
import { AvCell } from "../_components/ui/av-kit"
import { useGetAchievements } from "@/hooks/events/useGetAchievements"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { AchievementForm } from "./forms/AchievementForm"
import type { EventAchievement as Achievement } from "@boffmedia/shared"

function useAchievementsList() {
  const { achievements, error, isLoading, refetch } = useGetAchievements()
  return { data: achievements as Achievement[] | undefined, error, isLoading, refetch }
}

/** Rarity climbs through colour, so the rare ones stand out while scanning. */
const RARITY_TONE: Record<string, Tone> = {
  bronze: "neutral",
  silver: "neutral",
  gold: "warn",
  platinum: "info",
  diamond: "accent",
}

const CATEGORIES = ["competition", "challenge", "participation", "achievement"] as const

export function AchievementsAdmin() {
  const t = useTranslations("admin.achievements")
  const rarity = (r?: string) => (r && r in RARITY_TONE ? t(`rarity.${r}`) : (r ?? "—"))
  const category = (c?: string) => (CATEGORIES.some((known) => known === c) ? t(`category.${c}`) : (c ?? "—"))

  return (
    <AdminCrud<Achievement>
      title={t("title")}
      summary={(items) => <span>{t("totalPoints", { count: items.reduce((sum, a) => sum + (a.points ?? 0), 0) })}</span>}
      useList={useAchievementsList}
      FormComponent={AchievementForm}
      viewHref={() => "/logros"}
      onCreate={async (data: any) => {
        const { id, eventId, ...createData } = data
        await EventsService.createAchievement(eventId, createData)
      }}
      onUpdate={async (id, data: any) => {
        const { id: _id, eventId, ...updateData } = data
        await EventsService.updateAchievement(eventId, Number(id), updateData)
      }}
      searchFields={["name", "description"]}
      itemName={(a) => a.name}
      entityName={{ singular: t("singular"), plural: t("plural") }}
      filters={[
        {
          key: "category",
          label: t("colCategory"),
          allLabel: t("allCategories"),
          options: CATEGORIES.map((c) => ({ value: c, label: category(c) })),
          get: (a) => a.category ?? "",
        },
        {
          key: "rarity",
          label: t("colRarity"),
          allLabel: t("allRarities"),
          options: Object.keys(RARITY_TONE).map((r) => ({ value: r, label: rarity(r) })),
          get: (a) => a.rarity ?? "",
        },
      ]}
      columns={[
        { key: "name", label: t("colAchievement"), sortable: true, render: (a) => (
          <AvCell icon="trophy" title={a.name} sub={a.eventName ?? t("eventFallback", { id: a.eventId })} />
        )},
        { key: "category", label: t("colCategory"), render: (a) => category(a.category) },
        { key: "rarity", label: t("colRarity"), fold: "status", render: (a) => (
          <StatusTag icon="medal" tone={RARITY_TONE[a.rarity ?? ""] ?? "neutral"}>{rarity(a.rarity)}</StatusTag>
        )},
        { key: "points", label: t("colPoints"), numeric: true, sortable: true, sortValue: (a) => a.points ?? 0, render: (a) => a.points },
      ]}
    />
  )
}
