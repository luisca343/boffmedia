"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Badge, Button, Empty, ErrorState, Panel, Spinner } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import {
  ActivityFeed,
  EventHistory,
  ProfileHero,
  ProfileNote,
  StandingStrip,
  TournamentHistory,
  TrophyCase,
  useActivityItems,
  useTrophyItems,
} from "@/components/boffmedia/ui/profile"
import { useRoleLabel } from "@/components/boffmedia/ui/community/roleLabel"
import {
  useProfileParticipation,
  useProfileStanding,
  usePublicProfile,
  useUserActivity,
  useUserTrophies,
} from "@/hooks/profile/useProfileStats"

export function PublicProfileView({ handle }: { handle: string }) {
  const t = useTranslations("profile")
  const roleLabel = useRoleLabel()
  const { number } = useFormat()

  const { profile, isLoading, notFound, error, refetch } = usePublicProfile(handle)
  const userId = profile?.id
  // The sub-resources key off the handle the profile resolved to, so a
  // differently-cased URL still reads the same cache entries.
  const resolvedHandle = profile?.name ?? null
  const standingQ = useProfileStanding(resolvedHandle)
  const partQ = useProfileParticipation(resolvedHandle)
  const { trophies } = useUserTrophies(userId)
  const { activity } = useUserActivity(userId, 12)

  const trophyItems = useTrophyItems(trophies)
  const activityItems = useActivityItems(activity, partQ.participation?.events)

  if (isLoading) {
    return (
      <main className="wrap grid min-h-[60vh] place-items-center pb-[5.625rem] pt-[2.125rem]">
        <span className="inline-flex items-center gap-3 text-txt-muted">
          <Spinner /> {t("public.loading")}
        </span>
      </main>
    )
  }

  if (!profile) {
    // Only a 404 means the player does not exist; anything else is a failed
    // fetch and gets a retry instead of a false «not found».
    return (
      <main className="wrap pb-[5.625rem] pt-[4rem]">
        {error && !notFound ? (
          <ErrorState title={t("public.loadError")} onRetry={() => refetch()}>
            <Button variant="ghost" icon="back" href="/community">
              {t("public.backToCommunity")}
            </Button>
          </ErrorState>
        ) : (
          <Empty icon="users" title={t("public.notFoundTitle")} lead={t("public.notFoundBody")}>
            <Button variant="pri" icon="back" href="/community">
              {t("public.backToCommunity")}
            </Button>
          </Empty>
        )}
      </main>
    )
  }

  const standing = standingQ.standing
  const initial = (profile.name || "U").charAt(0).toUpperCase()
  const year = profile.memberSince ? new Date(profile.memberSince).getFullYear() : null
  const handleNode = (
    <>
      @<b>{profile.name}</b>
      {year != null && <> · {t("memberSince", { year })}</>}
    </>
  )
  const tags = (
    <>
      {profile.roles.map((r) => (
        <Badge key={r} tone="new">
          {roleLabel(r)}
        </Badge>
      ))}
    </>
  )

  const part = partQ.participation
  const showParticipation = !partQ.unavailable

  return (
    <main className="wrap pb-[5.625rem] pt-[2.125rem]">
      <div className="mb-[1.375rem]">
        <h1 className=" text-[clamp(2.875rem,5.4vw,4rem)]">{t("public.title", { name: profile.name })}</h1>
      </div>

      <ProfileHero
        name={profile.name || "—"}
        handle={handleNode}
        initial={initial}
        avatarUrl={profile.avatarUrl}
        coverUrl={profile.coverUrl}
        bio={profile.bio || undefined}
        tags={tags}
      />

      <div className="mb-4">
        <ProfileNote>{t("public.note", { name: profile.name })}</ProfileNote>
      </div>

      {/* Standing: the server's one row. Hidden while loading and when this API
          build has no endpoint; an error is said, never shown as zeros. */}
      {standing ? (
        <StandingStrip standing={standing} achievementTotal={trophies?.totalCount} className="mb-4" />
      ) : standingQ.error ? (
        <ErrorState size="inline" title={t("standing.loadError")} onRetry={() => standingQ.refetch()} className="mb-4" />
      ) : null}

      {showParticipation && (
        <div className="mb-4 grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,26rem),1fr))]">
          <ParticipationPanel
            title={t("participation.tournaments")}
            count={part?.tournaments.length}
            loading={partQ.isLoading}
            error={!!partQ.error}
            onRetry={() => partQ.refetch()}
            empty={t("participation.tournamentsEmpty", { name: profile.name })}
          >
            {part && part.tournaments.length > 0 && <TournamentHistory items={part.tournaments} />}
          </ParticipationPanel>
          <ParticipationPanel
            title={t("participation.events")}
            count={part?.events.length}
            loading={partQ.isLoading}
            error={!!partQ.error}
            onRetry={() => partQ.refetch()}
            empty={t("participation.eventsEmpty", { name: profile.name })}
          >
            {part && part.events.length > 0 && <EventHistory items={part.events} />}
          </ParticipationPanel>
        </div>
      )}

      <div className="grid items-start gap-4 [grid-template-columns:1.05fr_0.95fr] max-[1080px]:grid-cols-1">
        <Panel
          title={t("section.trophies")}
          aside={
            <Link href="/logros" className="-my-1.5 inline-block py-1.5 font-mono text-11 font-semibold uppercase tracking-caps text-accent no-underline hover:text-accent-bright focus-ring">
              {t("trophies.viewAll")}
            </Link>
          }
        >
          {trophyItems.length > 0 ? (
            <TrophyCase trophies={trophyItems} />
          ) : (
            <Empty size="panel" icon="trophy" title={t("trophies.emptyTitle")} lead={t("trophies.emptyBody")} />
          )}
        </Panel>

        <Panel title={t("section.activity")}>
          {activityItems.length > 0 ? (
            <ActivityFeed items={activityItems} />
          ) : (
            <Empty size="panel" icon="clock" title={t("activity.emptyTitle")} lead={t("activity.emptyBody")} />
          )}
        </Panel>
      </div>
    </main>
  )
}

function ParticipationPanel({
  title,
  count,
  loading,
  error,
  onRetry,
  empty,
  children,
}: {
  title: string
  count?: number
  loading: boolean
  error: boolean
  onRetry: () => void
  empty: string
  children?: React.ReactNode
}) {
  const t = useTranslations("profile")
  return (
    <Panel
      title={
        <span className="inline-flex items-baseline gap-2">
          {title}
          {count != null && count > 0 && <span className="font-mono text-11 font-medium text-txt-dim">{count}</span>}
        </span>
      }
      bodyClassName="p-0"
    >
      {loading ? (
        <div className="grid place-items-center p-6">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState size="inline" title={t("participation.loadError")} onRetry={onRetry} className="p-5" />
      ) : children ? (
        children
      ) : (
        <p className="px-5 py-4 font-body text-14/[1.45] text-txt-dim">{empty}</p>
      )}
    </Panel>
  )
}
