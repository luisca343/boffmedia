"use client"

import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import type { ScheduledStreamDto, ServerCreatorDto, WallStreamDto } from "@boffmedia/shared"
import { useServerCreators, useWall } from "../_hooks/queries"
import { MEWTWITCH_BASE, elapsedHm, languageName, twitchThumb } from "../_utils/twitch"
import { formatWhen } from "../_utils/when"
import {
  Avatar,
  BoffBadge,
  Button,
  LiveTag,
  Label,
  MonitorTile,
  Panel,
  StatePanel,
  TextLink,
} from "./ui"

/** The curation panel lives in MewTube's kit (D-46); both wall headers link to it for WINGULL2_ADMIN. */
const ADMIN_HREF = "/smartrotom/mewtube/admin"

/**
 * What the wall shows. An empty wall (nobody live, nothing scheduled) and an
 * offline one with no data draw nothing: the directory below carries the page.
 * An error is drawn, never read as empty (D-09).
 */
export function useWallView() {
  const online = useOnline()
  const wall = useWall()
  const live = wall.data?.live ?? []
  const next = wall.data?.next ?? null
  const state = toRegionState(wall, live.length === 0 && !next, online)
  const visible = state.kind === "error" || state.kind === "ready"
  return { wall, state, live, next, visible }
}

const isLinked = (s: { source: string }) => s.source === "linked"

/** Wording for the server's coded failures; anything else gets the generic sentence. */
function useWallErrorBody(serverCode: string | undefined): string {
  const t = useTranslations("mewtwitch.wall")
  switch (serverCode) {
    case "MEDIA_TWITCH_UNAVAILABLE":
      return t("errorMEDIA_TWITCH_UNAVAILABLE")
    case "MEDIA_UPSTREAM_NOT_CONFIGURED":
      return t("errorMEDIA_UPSTREAM_NOT_CONFIGURED")
    default:
      return t("errorGeneric")
  }
}

function Featured({ s }: { s: WallStreamDto }) {
  const t = useTranslations("mewtwitch.wall")
  const tag = useTranslations("mewtwitch.tag")
  const tc = useTranslations("mewtwitch.channel")
  const locale = useLocale()
  const { number } = useFormat()
  const { h, m } = elapsedHm(s.startedAt, Date.now())
  const language = languageName(s.language, locale)
  const href = `${MEWTWITCH_BASE}/stream/${s.login}`
  const thumb = twitchThumb(s.thumbnailUrl, 1280, 720)
  return (
    <Panel
      as="article"
      tone="live"
      className="flex min-w-0 flex-[1.3_1_480px] flex-col mtw-short:min-[768px]:basis-full mtw-short:min-[768px]:flex-row mtw-short:min-[768px]:items-start"
    >
      <Link
        href={href}
        aria-label={t("enter", { name: s.displayName })}
        className="relative block aspect-video bg-mtw-select mtw-short:min-[768px]:max-h-[calc(100vh_-_200px)] mtw-short:min-[768px]:w-[min(58%,calc((100vh_-_200px)*16/9))] mtw-short:min-[768px]:shrink-0"
      >
        {thumb && (
          <img src={thumb} alt="" referrerPolicy="no-referrer" className="block h-full w-full object-cover" />
        )}
        <LiveTag className="absolute left-3 top-3">{tag("live")}</LiveTag>
        <span className="absolute right-3 top-3 inline-flex h-[22px] items-center bg-mtw-bg px-2 font-mtw-mono text-mtw-num font-semibold text-mtw-ink">
          {tc("viewing", { count: s.viewerCount, display: number(s.viewerCount) })}
        </span>
      </Link>
      <div className="flex min-w-0 flex-col gap-3 p-5 pt-4 mtw-short:min-[768px]:flex-1 mtw-short:min-[768px]:gap-2.5 mtw-short:min-[768px]:px-[18px] mtw-short:min-[768px]:py-3.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Avatar
            kind={s.player ? "player" : "external"}
            size={40}
            src={s.profileImageUrl}
            name={s.displayName}
            decorative
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2">
              <Link
                href={`${MEWTWITCH_BASE}/user/${s.login}`}
                className="truncate font-mtw text-mtw-name text-mtw-ink transition-colors hover:text-mtw-pick-soft"
              >
                {s.displayName}
              </Link>
              {isLinked(s) && <BoffBadge />}
            </span>
            {s.gameId && (
              <Link
                href={`${MEWTWITCH_BASE}/game/${s.gameId}`}
                className="truncate font-mtw text-mtw-meta text-mtw-pick-text transition-colors hover:text-mtw-pick-soft"
              >
                {s.gameName}
              </Link>
            )}
          </div>
          <span className="font-mtw-mono text-mtw-num text-mtw-ink-3 mtw-short:min-[768px]:basis-full">
            {t("onAir", { h, m })}
          </span>
        </div>
        <Link
          href={href}
          title={s.title}
          className="line-clamp-3 font-mtw-display text-mtw-h3 text-mtw-ink transition-colors [text-wrap:balance] hover:text-mtw-pick-soft mtw-short:line-clamp-2"
        >
          {s.title}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" href={href}>
            {t("enterShort")}
          </Button>
          <span className="flex-1" />
          {language && (
            <span className="inline-flex h-6 items-center border border-mtw-line-2 px-2 font-mtw text-mtw-num text-mtw-ink-2">
              {language}
            </span>
          )}
        </div>
      </div>
    </Panel>
  )
}

function ScheduledTile({ next, creators }: { next: ScheduledStreamDto; creators: readonly ServerCreatorDto[] | undefined }) {
  const t = useTranslations("mewtwitch.wall")
  const { intlLocale } = useFormat()
  const creator = creators?.find((c) => c.twitchUserId === next.twitchUserId)
  return (
    <MonitorTile
      href={`${MEWTWITCH_BASE}/user/${next.login}`}
      ariaLabel={t("scheduledLabel", { name: next.displayName, when: formatWhen(next.startTime, intlLocale) })}
      avatarKind={creator?.player ? "player" : "external"}
      avatarSrc={creator?.profileImageUrl}
      name={next.displayName}
      title={next.title}
      variant="scheduled"
      when={formatWhen(next.startTime, intlLocale)}
      scheduledLabel={t("scheduled")}
      badge={creator && isLinked(creator) ? <BoffBadge /> : undefined}
    />
  )
}

/** Twitch-Home (D-44): who of the server is on air, above the directory of Twitch. */
export function LiveWall() {
  const t = useTranslations("mewtwitch.wall")
  const ts = useTranslations("mewtwitch.states")
  const tag = useTranslations("mewtwitch.tag")
  const { number, intlLocale } = useFormat()
  const { wall, state, live, next, visible } = useWallView()
  const creators = useServerCreators()
  const { isRotomAdmin } = useMediaIdentity()
  const errorBody = useWallErrorBody(state.kind === "error" ? state.serverCode : undefined)

  if (!visible) return null

  const [featured, ...others] = live
  return (
    <section aria-labelledby="mtw-wall-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-col gap-1">
          <h1 id="mtw-wall-title" className="m-0 font-mtw-display text-mtw-h1 text-mtw-ink">
            {t("title")}
          </h1>
          <Label>{t("subtitle")}</Label>
        </div>
        <div className="flex flex-wrap items-center gap-x-4">
          {/* The live count is the top bar's status line (home.statusWall); saying it twice is noise. */}
          {isRotomAdmin && <TextLink href={ADMIN_HREF}>{t("manage")}</TextLink>}
        </div>
      </div>

      {state.kind === "error" && (
        <StatePanel
          kind="error"
          code={`${ts("errorWord")} ${state.status || state.code} · wall`}
          title={state.serverCode === "MEDIA_TWITCH_UNAVAILABLE" ? ts("errorTitle") : t("errorTitleServer")}
          body={errorBody}
          actions={
            <Button variant="primary" onClick={() => void wall.refetch()}>
              {ts("retryNow")}
            </Button>
          }
        />
      )}

      {state.kind === "ready" && featured && (
        <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
          <Featured s={featured} />
          <div className="grid min-w-0 flex-[1_1_420px] gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))]">
            {others.map((s) => (
              <MonitorTile
                key={s.twitchUserId}
                href={`${MEWTWITCH_BASE}/stream/${s.login}`}
                ariaLabel={t("tileLabel", { name: s.displayName, count: s.viewerCount, display: number(s.viewerCount) })}
                avatarKind={s.player ? "player" : "external"}
                avatarSrc={s.profileImageUrl}
                thumbnailSrc={twitchThumb(s.thumbnailUrl, 640, 360)}
                name={s.displayName}
                title={s.title}
                liveLabel={tag("live")}
                viewers={number(s.viewerCount)}
                badge={isLinked(s) ? <BoffBadge /> : undefined}
              />
            ))}
            {next && <ScheduledTile next={next} creators={creators.data} />}
          </div>
        </div>
      )}

      {state.kind === "ready" && !featured && next && (
        <Panel as="section" tone="pending" className="flex flex-col items-start gap-3 p-6">
          <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink [text-wrap:balance]">{t("nobodyTitle")}</h2>
          <p className="m-0 font-mtw text-mtw-body text-mtw-ink-2">{t("nobodyNext")}</p>
          <div className="flex flex-col gap-1 self-stretch bg-mtw-raised p-3 sm:self-start sm:pr-8">
            <span className="font-mtw-mono text-mtw-label text-mtw-ink">{formatWhen(next.startTime, intlLocale)}</span>
            <span className="font-mtw text-mtw-meta text-mtw-ink">
              {next.displayName} · {next.title}
            </span>
          </div>
          <Button variant="outline" href="#mtw-directory">
            {t("seeDirectory")}
          </Button>
        </Panel>
      )}
    </section>
  )
}
