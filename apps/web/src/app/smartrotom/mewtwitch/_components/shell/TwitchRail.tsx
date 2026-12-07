"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useFollows } from "@/components/smartrotom/behavior/media/libraryQueries"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useLinkedCreatorIds } from "../../_hooks/queries"
import { useStreamsByUserIds, useTopStreams, useUsersByIds } from "../../_hooks/useTwitch"
import { MEWTWITCH_BASE } from "../../_utils/twitch"
import { Avatar, I, Label, Skeleton, TextButton, TextLink, cx } from "../ui"

const RAIL_COUNT = 6
/** Rows of the followed list: live channels first, then the rest, up to this many. */
const FOLLOW_ROWS = 12

type Variant = "rail" | "drawer"

/**
 * One class string per piece per variant, written out in full so Tailwind sees
 * them. `rail` is the column: 248 px at 1024 and up, and at 768-1023 px the 80 px
 * form (icons over 11 px labels, 56 px items, names visually hidden but kept in
 * the accessible names). `drawer` is always the full form.
 */
const COMPACT = {
  logo: "max-[1023px]:justify-center max-[1023px]:px-0",
  word: "max-[1023px]:hidden",
  nav: "max-[1023px]:h-14 max-[1023px]:flex-col max-[1023px]:justify-center max-[1023px]:gap-1 max-[1023px]:px-0.5 max-[1023px]:text-center max-[1023px]:text-[11px] max-[1023px]:leading-[1.2]",
  section: "max-[1023px]:sr-only",
  list: "max-[1023px]:mt-4",
  row: "max-[1023px]:justify-center max-[1023px]:px-0",
  hidden: "max-[1023px]:sr-only",
}

function NavItem({
  href,
  current,
  compact,
  icon,
  onNavigate,
  children,
}: {
  href: string
  current: boolean
  compact: string
  icon: React.ReactNode
  onNavigate?: () => void
  children: string
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={cx(
        "flex h-11 items-center gap-3 rounded-mtw px-3 font-mtw text-mtw-body font-semibold transition-colors",
        compact,
        current ? "bg-mtw-select text-mtw-ink" : "text-mtw-ink-2 hover:text-mtw-ink",
      )}
    >
      {icon}
      <span>{children}</span>
    </Link>
  )
}

/** The six most-watched live channels (D-29 stand-in for the F3 list), from the directory's own first page. */
function MostWatched({ variant, onNavigate }: { variant: Variant; onNavigate?: () => void }) {
  const t = useTranslations("mewtwitch.shell")
  const { compact: short, number } = useFormat()
  const online = useOnline()
  const top = useTopStreams()
  const streams = (top.data?.pages[0]?.items ?? []).slice(0, RAIL_COUNT)
  const avatars = useUsersByIds(streams.map((s) => s.user_id))
  // Square heads only for channels the server linked to a player (D-42).
  const linked = useLinkedCreatorIds().data
  const state = toRegionState(top, streams.length === 0, online)
  const compact = variant === "rail"

  return (
    <div className={cx("flex flex-col gap-1", compact && COMPACT.list)}>
      <Label as="h2" className={cx("flex h-11 items-end px-3 pb-2", compact && COMPACT.section)}>
        {t("mostWatched")}
      </Label>
      {state.kind === "loading" &&
        Array.from({ length: RAIL_COUNT }, (_, i) => (
          <div key={i} className={cx("flex h-11 items-center gap-2.5 px-3", compact && COMPACT.row)}>
            <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
            <Skeleton className={cx("h-3 flex-1", compact && COMPACT.word)} />
          </div>
        ))}
      {(state.kind === "error" || state.kind === "offline") && (
        <div role="status" className={cx("flex flex-col items-start gap-1 px-3 text-mtw-meta text-mtw-ink-3", compact && "max-[1023px]:items-center max-[1023px]:px-0")}>
          <I.alert size={16} className="shrink-0 text-mtw-warn-text" />
          <span className={cx(compact && COMPACT.hidden)}>
            {state.kind === "offline" ? t("railOffline") : t("railError")}
          </span>
          <TextButton onClick={state.retry} className={cx(compact && COMPACT.hidden)}>
            {t("retry")}
          </TextButton>
        </div>
      )}
      {state.kind === "empty" && (
        <p className={cx("m-0 px-3 text-mtw-meta text-mtw-ink-3", compact && COMPACT.hidden)}>{t("railEmpty")}</p>
      )}
      {state.kind === "ready" &&
        streams.map((s) => {
          const avatar = avatars.data?.find((u) => u.id === s.user_id)?.profile_image_url
          const viewers = short(s.viewer_count)
          return (
            <Link
              key={s.id}
              href={`${MEWTWITCH_BASE}/stream/${s.user_login}`}
              onClick={onNavigate}
              aria-label={t("railItem", { name: s.user_name, count: s.viewer_count, display: number(s.viewer_count) })}
              className={cx(
                "flex h-11 items-center gap-2.5 rounded-mtw px-3 text-mtw-ink transition-colors hover:bg-mtw-raised",
                compact && COMPACT.row,
              )}
            >
              <Avatar kind={linked?.has(s.user_id) ? "player" : "external"} size={28} src={avatar} name={s.user_name} decorative live />
              <span className={cx("min-w-0 flex-1 truncate text-mtw-meta font-medium", compact && COMPACT.hidden)}>
                {s.user_name}
              </span>
              <span className={cx("font-mtw-mono text-mtw-num text-mtw-live-text", compact && COMPACT.hidden)}>{viewers}</span>
            </Link>
          )
        })}
    </div>
  )
}

/**
 * Twitch-Rail F3: for a player, 'Siguiendo · n en directo' replaces the most
 * watched list. Live channels first (most viewers first) with the live mark
 * and the viewer count, then the others with 'off'. Live state is one Helix
 * call per 100 followed channels, polled every 60 s; a failure of that call
 * keeps the followed channels listed and says it could not tell who is live.
 */
function Following({ variant, onNavigate }: { variant: Variant; onNavigate?: () => void }) {
  const t = useTranslations("mewtwitch.shell")
  const { compact: short, number } = useFormat()
  const online = useOnline()
  const follows = useFollows("twitch")
  const ids = (follows.data ?? []).map((f) => f.channelId)
  const streams = useStreamsByUserIds(ids)
  const liveById = new Map((streams.data ?? []).map((s) => [s.user_id, s]))
  const liveIds = ids
    .filter((id) => liveById.has(id))
    .sort((a, b) => (liveById.get(b)?.viewer_count ?? 0) - (liveById.get(a)?.viewer_count ?? 0))
  const restIds = ids.filter((id) => !liveById.has(id))
  const shown = [...liveIds, ...restIds].slice(0, FOLLOW_ROWS)
  const people = useUsersByIds(shown)
  const linked = useLinkedCreatorIds().data
  const compact = variant === "rail"

  const followState = toRegionState(follows, ids.length === 0, online)
  const streamState = ids.length > 0 ? toRegionState(streams, false, online) : null
  const loading = followState.kind === "loading" || (followState.kind === "ready" && streamState?.kind === "loading")
  const liveUnknown = streamState?.kind === "error" || streamState?.kind === "offline"
  const heading = streamState?.kind === "ready" ? t("followingLive", { count: liveIds.length }) : t("following")

  return (
    <div className={cx("flex flex-col gap-1", compact && COMPACT.list)}>
      <Label as="h2" className={cx("flex h-11 items-end px-3 pb-2", compact && COMPACT.section)}>
        {heading}
      </Label>
      {loading &&
        Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={cx("flex h-11 items-center gap-2.5 px-3", compact && COMPACT.row)}>
            <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
            <Skeleton className={cx("h-3 flex-1", compact && COMPACT.word)} />
          </div>
        ))}
      {(followState.kind === "error" || followState.kind === "offline") && (
        <div role="status" className={cx("flex flex-col items-start gap-1 px-3 text-mtw-meta text-mtw-ink-3", compact && "max-[1023px]:items-center max-[1023px]:px-0")}>
          <I.alert size={16} className="shrink-0 text-mtw-warn-text" />
          <span className={cx(compact && COMPACT.hidden)}>
            {followState.kind === "offline" ? t("railOffline") : t("followingError")}
          </span>
          <TextButton onClick={followState.retry} className={cx(compact && COMPACT.hidden)}>
            {t("retry")}
          </TextButton>
        </div>
      )}
      {followState.kind === "empty" && (
        <div className={cx("flex flex-col items-start gap-0.5 px-3", compact && COMPACT.hidden)}>
          <p className="m-0 text-mtw-meta text-mtw-ink-3">{t("followingEmpty")}</p>
          <TextLink href={MEWTWITCH_BASE} onClick={onNavigate}>
            {t("followingEmptyLink")}
          </TextLink>
        </div>
      )}
      {liveUnknown && (
        <div role="status" className={cx("flex flex-col items-start gap-1 px-3 text-mtw-meta text-mtw-ink-3", compact && "max-[1023px]:items-center max-[1023px]:px-0")}>
          <I.alert size={16} className="shrink-0 text-mtw-warn-text" />
          <span className={cx(compact && COMPACT.hidden)}>{t("followingLiveError")}</span>
          <TextButton onClick={streamState.retry} className={cx(compact && COMPACT.hidden)}>
            {t("retry")}
          </TextButton>
        </div>
      )}
      {followState.kind === "ready" &&
        !loading &&
        shown.map((id) => {
          const s = liveById.get(id)
          const person = people.data?.find((u) => u.id === id)
          const login = s?.user_login ?? person?.login
          const name = s?.user_name ?? person?.display_name
          // A followed channel Twitch no longer returns has no page to open: it is left out.
          if (!login || !name) return null
          const viewers = s ? short(s.viewer_count) : ""
          return (
            <Link
              key={id}
              href={s ? `${MEWTWITCH_BASE}/stream/${login}` : `${MEWTWITCH_BASE}/user/${login}`}
              onClick={onNavigate}
              aria-label={s ? t("railItem", { name, count: s.viewer_count, display: number(s.viewer_count) }) : t("followingOffline", { name })}
              className={cx(
                "flex h-11 items-center gap-2.5 rounded-mtw px-3 transition-colors hover:bg-mtw-raised",
                s ? "text-mtw-ink" : "text-mtw-ink-3",
                compact && COMPACT.row,
              )}
            >
              <Avatar kind={linked?.has(id) ? "player" : "external"} size={28} src={person?.profile_image_url} name={name} decorative live={!!s} />
              <span className={cx("min-w-0 flex-1 truncate text-mtw-meta font-medium", compact && COMPACT.hidden)}>{name}</span>
              <span className={cx("font-mtw-mono text-mtw-num", s ? "text-mtw-live-text" : "text-mtw-ink-3", compact && COMPACT.hidden)}>
                {s ? viewers : t("followingOff")}
              </span>
            </Link>
          )
        })}
    </div>
  )
}

/**
 * MewTwitch's rail (S-34): wordmark, the sections (En directo, Categorias, Clips,
 * Historial) and, below them, 'Siguiendo' for a player or Más vistos ahora for
 * everyone else. There is no Party item and no account footer (D-29).
 */
export function TwitchRail({ variant = "rail", onNavigate }: { variant?: Variant; onNavigate?: () => void }) {
  const t = useTranslations("mewtwitch.shell")
  const pathname = usePathname()
  const compact = variant === "rail"
  const { kind } = useMediaIdentity()
  const navCompact = compact ? COMPACT.nav : ""
  const onCategories = pathname === `${MEWTWITCH_BASE}/categories` || pathname.startsWith(`${MEWTWITCH_BASE}/game/`)

  return (
    <div
      className={cx(
        "box-border flex min-h-full flex-col gap-1 pb-4",
        compact ? "px-3 max-[1023px]:px-2" : "px-3",
      )}
    >
      <Link
        href={MEWTWITCH_BASE}
        onClick={onNavigate}
        aria-label={t("homeLabel")}
        className={cx("flex h-16 shrink-0 items-center gap-2.5 px-1 text-mtw-ink", compact && COMPACT.logo)}
      >
        <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-mtw bg-mtw-btn text-white">
          <I.signal />
        </span>
        <span className={cx("font-mtw-wordmark text-mtw-wordmark", compact && COMPACT.word)}>
          Mew<span className="text-mtw-pick-text">twitch</span>
        </span>
      </Link>
      <nav aria-label={t("sections")} className="flex flex-col gap-0.5">
        <NavItem href={MEWTWITCH_BASE} current={pathname === MEWTWITCH_BASE} compact={navCompact} icon={<I.screen size={18} />} onNavigate={onNavigate}>
          {t("navLive")}
        </NavItem>
        <NavItem href={`${MEWTWITCH_BASE}/categories`} current={onCategories} compact={navCompact} icon={<I.grid size={18} />} onNavigate={onNavigate}>
          {t("navCategories")}
        </NavItem>
        <NavItem
          href={`${MEWTWITCH_BASE}/clips`}
          current={pathname === `${MEWTWITCH_BASE}/clips`}
          compact={navCompact}
          icon={<I.clip size={18} />}
          onNavigate={onNavigate}
        >
          {t("navClips")}
        </NavItem>
        <NavItem
          href={`${MEWTWITCH_BASE}/history`}
          current={pathname === `${MEWTWITCH_BASE}/history`}
          compact={navCompact}
          icon={<I.history size={18} />}
          onNavigate={onNavigate}
        >
          {t("navHistory")}
        </NavItem>
      </nav>
      {kind === "player" ? (
        <Following variant={variant} onNavigate={onNavigate} />
      ) : (
        <MostWatched variant={variant} onNavigate={onNavigate} />
      )}
    </div>
  )
}
