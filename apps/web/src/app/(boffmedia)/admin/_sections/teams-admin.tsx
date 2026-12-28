"use client"

import { useState, useMemo } from "react"
import { useTranslations } from "next-intl"
import { StatusTag } from "@boffmedia/ui"
import { AdminCrud } from "../_components/ui/av-crud"
import { AvCell } from "../_components/ui/av-kit"
import { TEAM_TAG, UNKNOWN_TAG } from "../_components/ui/av-status"
import { useGetTeams } from "@/hooks/events/useGetTeams"
import { useGetEvents } from "@/hooks/events/useGetEvents"
import { EventsService } from "@/services/api/boffmedia/eventsService"
import { TeamForm } from "./forms/TeamForm"
import type { Team } from "@boffmedia/shared"

function useTeamsList() {
  const { teams, error, isLoading, refetch } = useGetTeams()
  return { data: teams as Team[] | undefined, error, isLoading, refetch }
}

export function TeamsAdmin() {
  const tr = useTranslations("admin.teams")
  const { events } = useGetEvents()
  const eventMap = useMemo(() => {
    const map: Record<number, string> = {}
    events?.forEach((e) => {
      map[e.id] = e.title
    })
    return map
  }, [events])

  const statusLabel = (status?: string) => (status && status in TEAM_TAG ? tr(`status.${status}`) : (status ?? "—"))

  return (
    <AdminCrud<Team>
      title={tr("title")}
      useList={useTeamsList}
      FormComponent={TeamForm}
      onCreate={async (data: any) => {
        // eventId travels in the URL — the DTO forbids it in the body.
        const { id, eventId, ...teamData } = data
        await EventsService.createTeam(eventId, teamData)
      }}
      onUpdate={async (id, data: any) => {
        const { id: _id, eventId, ...teamData } = data as any
        await EventsService.updateTeam(eventId, Number(id), teamData)
      }}
      searchFields={["name", "tag"]}
      itemName={(team) => team.name}
      entityName={{ singular: tr("singular"), plural: tr("plural") }}
      filters={[
        {
          key: "event",
          label: tr("colEvent"),
          allLabel: tr("allEvents"),
          options: (events ?? []).map((e) => ({ value: String(e.id), label: e.title })),
          get: (team) => String(team.eventId),
        },
      ]}
      columns={[
        { key: "name", label: tr("colTeam"), sortable: true, render: (team) => (
          <AvCell image={team.icon} icon="users" title={team.name} sub={team.tag} />
        )},
        { key: "eventId", label: tr("colEvent"), render: (team) => eventMap[team.eventId] || `#${team.eventId}` },
        { key: "status", label: tr("colStatus"), fold: "status", render: (team) => (
          <StatusTag {...(TEAM_TAG[team.status ?? ""] ?? UNKNOWN_TAG)}>{statusLabel(team.status)}</StatusTag>
        )},
        { key: "totalScore", label: tr("colPoints"), numeric: true, sortable: true, sortValue: (team) => team.totalScore ?? 0, render: (team) => team.totalScore ?? 0 },
      ]}
    />
  )
}
