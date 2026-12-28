"use client"

import { useTranslations } from "next-intl"
import { AdminCrud } from "../_components/ui/av-crud"
import { AvCell, formatAdminDate } from "../_components/ui/av-kit"
import { useGetGames } from "@/hooks/events/useGetGames"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { GameForm } from "./forms/GameForm"
import type { Game, CreateGameDto, UpdateGameDto } from "@boffmedia/shared"

function useGamesList() {
  const { games, error, isLoading, refetch } = useGetGames()
  return { data: games as Game[] | undefined, error, isLoading, refetch }
}

export function GamesAdmin() {
  const t = useTranslations("admin.games")
  return (
    <AdminCrud<Game>
      title={t("title")}
      useList={useGamesList}
      FormComponent={GameForm}
      onCreate={async (data) => { await EventsService.createGame(data as CreateGameDto) }}
      onUpdate={async (id, data) => { await EventsService.updateGame(Number(id), data as UpdateGameDto) }}
      onDelete={async (id) => { await EventsService.deleteGame(Number(id)) }}
      searchFields={["title", "description"]}
      itemName={(g) => g.title}
      entityName={{ singular: t("singular"), plural: t("plural") }}
      viewHref={(g) => `/juegos/${g.id}`}
      columns={[
        { key: "title", label: t("colGame"), sortable: true, render: (g) => (
          <AvCell image={g.icon} icon="gamepad" title={g.title} sub={g.description} />
        )},
        { key: "createdAt", label: t("colDate"), sortable: true, sortValue: (g) => Date.parse(g.createdAt), render: (g) => formatAdminDate(g.createdAt) },
      ]}
    />
  )
}
