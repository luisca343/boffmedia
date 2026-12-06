"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import {
  Badge,
  Banner,
  Button,
  CAPTION_11,
  Empty,
  Panel,
  ErrorState,
  LoadingState,
  Seg,
  cn,
} from "@boffmedia/ui"
import { STATUS_BADGE } from "@/components/boffmedia/ui/events/status-map"
import { useFormat } from "@boffmedia/ui/useFormat"
import {
  AccountForm,
  ActivityFeed,
  ProfileHero,
  StandingStrip,
  TrophyCase,
  useActivityItems,
  useTrophyItems,
  type ProfileMetric,
} from "@/components/boffmedia/ui/profile"
import { ImageCropDialog } from "@/components/shared/media/ImageCropDialog"
import { useBoffSession } from "@/services/useBoffSession"
import { useRoleLabel } from "@/components/boffmedia/ui/community/roleLabel"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import {
  useProfileParticipation,
  useProfileStanding,
  useUserActivity,
  useUserTrophies,
} from "@/hooks/profile/useProfileStats"
import { ResendVerificationButton } from "@/components/boffmedia/ui/auth"
import { useProfileEditor } from "./useProfileEditor"
import { LinkedAccountsPanel } from "./LinkedAccountsPanel"
import { DataExportPanel } from "./DataExportPanel"
import { ProfileTournamentsTab } from "./ProfileTournamentsTab"

export function ProfileView({
  discordEnabled = false,
  twitchEnabled = false,
}: {
  discordEnabled?: boolean
  twitchEnabled?: boolean
}) {
  const t = useTranslations("profile")
  const { number } = useFormat()
  const { session, status, update } = useBoffSession()
  const roleLabel = useRoleLabel()
  const user = session?.user
  const rotomUuid = useRotomUuid()

  const userId = user?.id ? Number(user.id) : null
  // The username is the public handle (the «Pública» tab links /u/<name>).
  const handleName = user?.name ?? null
  const standingQ = useProfileStanding(handleName)
  const { participation } = useProfileParticipation(handleName)
  const { trophies } = useUserTrophies(userId)
  const { activity } = useUserActivity(userId, 12)
  const trophyItems = useTrophyItems(trophies)
  const activityItems = useActivityItems(activity, participation?.events)

  const router = useRouter()
  const [view, setView] = React.useState<"privada" | "torneos">("privada")
  // Deep-link `/perfil?tab=torneos` → open the tab on mount (client-only, no Suspense caveat).
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "torneos") setView("torneos")
  }, [])
  const isTours = view === "torneos"
  // «Pública» is a dedicated route (`/u/[handle]`), so that segment navigates there.
  const onTab = (v: string) => {
    if (v === "publica") {
      if (user?.name) router.push(`/u/${encodeURIComponent(user.name)}`)
      return
    }
    setView(v === "torneos" ? "torneos" : "privada")
  }

  const {
    full,
    editing,
    setEditing,
    saving,
    uploading,
    coverUploading,
    avatarOverride,
    coverOverride,
    values,
    setValues,
    fileRef,
    coverRef,
    handleSave,
    handleFile,
    handleCoverFile,
    cropTarget,
    cancelCrop,
    confirmCrop,
    handleUnlink,
  } = useProfileEditor({ userId, user, update })

  if (status === "loading") {
    return (
      <main className="wrap grid min-h-[60vh] place-items-center">
        <LoadingState size="page" />
      </main>
    )
  }

  if (!user) {
    return (
      <main className="wrap">
        <Empty icon="user" title={t("loggedOut.title")} description={t("loggedOut.body")}>
          <Button variant="pri" icon="user" href="/entrar">
            {t("loggedOut.cta")}
          </Button>
        </Empty>
      </main>
    )
  }

  const initial = (user.name || "U").charAt(0).toUpperCase()
  const year = full?.createdAt ? new Date(full.createdAt).getFullYear() : null
  const mcLinked = !!rotomUuid
  const steamLinked = Boolean(full?.steamId)
  const twitchLinked = Boolean(full?.twitchId)

  // ── Hero metrics from the server's standing row (null rank = not on the board).
  const standing = standingQ.standing
  const metrics: ProfileMetric[] | undefined =
    standing && standing.rank != null
      ? [
          { v: `#${number(standing.rank)}`, l: t("stats.rank") },
          { v: number(standing.totalPoints), l: t("stats.points") },
        ]
      : undefined

  const handle = (
    <>
      @<b>{user.name}</b>
      {year != null && <> · {t("memberSince", { year })}</>}
    </>
  )

  const tags = (
    <>
      {(user.roles ?? []).map((r) => (
        <Badge key={r} {...STATUS_BADGE.tag}>
          {roleLabel(r)}
        </Badge>
      ))}
      {mcLinked && <Badge {...STATUS_BADGE.open}>Minecraft</Badge>}
    </>
  )

  return (
    <main className="wrap pb-[5.625rem] pt-[2.125rem]">
      <div className="mb-[1.375rem] flex flex-wrap items-end justify-between gap-[1.375rem]">
        <div>
          <span className={cn(CAPTION_11, "text-txt-muted")}>{isTours ? t("tours.kicker") : t("kicker")}</span>
          <h1 className="mt-2 text-[clamp(2.875rem,5.4vw,4rem)]">{isTours ? t("tours.title") : t("title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Seg
            value={view}
            onChange={onTab}
            options={[
              { value: "privada", label: t("tabs.private") },
              { value: "publica", label: t("tabs.public") },
              { value: "torneos", label: t("tabs.tournaments") },
            ]}
          />
          {!isTours && (
            <Button
              variant={editing ? "pri" : "default"}
              icon={editing ? "check" : "cog"}
              loading={saving}
              onClick={editing ? handleSave : () => setEditing(true)}
            >
              {editing ? t("save") : t("edit")}
            </Button>
          )}
        </div>
      </div>

      {isTours ? (
        <ProfileTournamentsTab />
      ) : (
        <>
          {/* Read from the profile fetch, not the session: the JWT caches
              `user` until the next refresh, so a banner keyed off it would
              still be up after the player verified. `full` is refetched. */}
          {full?.emailVerified === false && (
            <Banner
              tone="warn"
              title={t("emailUnverified.title")}
              className="mb-[1.125rem]"
              actions={
                user.email ? (
                  <ResendVerificationButton email={user.email} size="sm" />
                ) : undefined
              }
            >
              {t("emailUnverified.lead")}
            </Banner>
          )}

          <ProfileHero
            name={user.name || "—"}
            handle={handle}
            initial={initial}
            avatarUrl={avatarOverride ?? user.image ?? full?.profilePicture}
            coverUrl={coverOverride ?? full?.coverImage}
            bio={full?.bio || undefined}
            tags={tags}
            metrics={metrics}
            editable
            uploading={uploading}
            coverUploading={coverUploading}
            avatarLabel={t("avatar.change")}
            coverLabel={t("cover.change")}
            onAvatarClick={() => !uploading && fileRef.current?.click()}
            onCoverClick={() => !coverUploading && coverRef.current?.click()}
          />
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
          <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={handleCoverFile} />

          {/* The avatar is chamfered (`.cut-seal`) exactly as ProfileHero clips it —
              nothing on Boffmedia is a circle. The cover band is 236px tall across
              the full width, so ~4:1 is what actually gets seen. */}
          <ImageCropDialog
            open={Boolean(cropTarget)}
            src={cropTarget?.src ?? null}
            file={cropTarget?.file ?? null}
            aspect={cropTarget?.kind === "cover" ? 4 : 1}
            shape={cropTarget?.kind === "cover" ? "square" : "seal"}
            title={cropTarget?.kind === "cover" ? t("cover.change") : t("avatar.change")}
            busy={uploading || coverUploading}
            onCancel={cancelCrop}
            onConfirm={confirmCrop}
          />

          {standing ? (
            <StandingStrip standing={standing} achievementTotal={trophies?.totalCount} className="mb-4" />
          ) : standingQ.error ? (
            <ErrorState size="inline" title={t("standing.loadError")} onRetry={() => standingQ.refetch()} className="mb-4" />
          ) : null}

          {/* Two independent column stacks (handoff pf-grid → pf-col) so a tall
              panel never opens a gap under a shorter one in the same row. */}
          <div className="grid items-start gap-4 [grid-template-columns:1.05fr_0.95fr] max-[1080px]:grid-cols-1">
            <div className="grid min-w-0 gap-4">
              <Panel title={t("section.account")}>
                <AccountForm
                  values={values}
                  editing={editing}
                  showBio
                  onChange={(f, v) => setValues((prev) => ({ ...prev, [f]: v }))}
                />
              </Panel>

              <Panel
                title={t("section.trophies")}
                aside={
                  <Link href="/logros" className={cn(CAPTION_11, "inline-flex min-h-6 items-center text-accent no-underline hover:text-accent-bright focus-ring")}>
                    {t("trophies.viewAll")}
                  </Link>
                }
              >
                {trophyItems.length > 0 ? (
                  <TrophyCase trophies={trophyItems} />
                ) : (
                  <Empty size="panel" icon="trophy" title={t("trophies.emptyTitle")} description={t("trophies.emptyBody")} />
                )}
              </Panel>
            </div>

            <div className="grid min-w-0 gap-4">
              <LinkedAccountsPanel
                googleId={full?.googleId}
                discordId={full?.discordId}
                steamLinked={steamLinked}
                twitchLinked={twitchLinked}
                mcLinked={mcLinked}
                mcUsername={user.smartRotomUser?.username}
                editing={editing}
                discordEnabled={discordEnabled}
                twitchEnabled={twitchEnabled}
                onUnlink={handleUnlink}
                // A fresh link changes mcLinked and the SmartRotom half of the
                // session, neither of which the page can know about otherwise.
                //
                // `update()` FIRST, and awaited: a bare reload re-runs the jwt
                // callback with `trigger === undefined`, which deliberately does
                // NOT refetch (see authOptions — refetching on every page load
                // caused a refresh storm). The cookie would keep its pre-link
                // claims, `smartRotomUser` would stay undefined for up to 55
                // minutes, and the account would read as unlinked however many
                // times the player reloaded. Only `trigger === 'update'` pulls
                // the new SmartRotom identity down.
                onMinecraftLinked={async () => {
                  await update()
                  window.location.reload()
                }}
              />

              <Panel title={t("section.activity")}>
                {activityItems.length > 0 ? (
                  <ActivityFeed items={activityItems} />
                ) : (
                  <Empty size="panel" icon="clock" title={t("activity.emptyTitle")} description={t("activity.emptyBody")} />
                )}
              </Panel>

              {/* Below the linked accounts, because it is the same kind of
                  thing: what the site holds about you and what you can do about
                  it. */}
              <DataExportPanel />
            </div>
          </div>
        </>
      )}
    </main>
  )
}
