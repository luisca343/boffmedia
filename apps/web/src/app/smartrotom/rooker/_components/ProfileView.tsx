"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { usePokemonStore } from "@/stores/pokemonStore"
import { PresenceBadge } from "@/components/smartrotom/PresenceBadge"
import { useGlobalPresence } from "@/services/useGlobalPresence"
import {
  Avatar,
  Button,
  EmptyState,
  FeedSkeleton,
  Icon,
  PostSkeleton,
  SectionTitle,
  SegTabs,
  Skeleton,
  Sprite,
  StatPill,
  SubHeader,
  Verified,
} from "./ui"
import { PostCard } from "./PostCard"
import { DexTile } from "./DexTile"
import { useFollow, useProfile, useProfilePosts, useRookerUuid } from "../_hooks/queries"
import { useVitrina } from "../_hooks/useVitrina"
import { useFormat } from "../_hooks/useFormat"
import { useRequireSignIn } from "../_hooks/useRequireSignIn"
import { usePaneStore } from "../_stores/paneStore"
import { mergeById } from "../_utils/pages"
import type { ProfileTab } from "../_types"

/**
 * A trainer's page, in the column (`/rooker/<handle>`: your own from the rail, or a
 * deep link) or in the reading pane (`?p=u:<handle>`). Same content both times; only the
 * title bar differs, because the pane has its own header.
 *
 * The banner is tinted by their **partner Pokémon**, the one thing on this page they
 * chose rather than earned. Everything else is derived and cannot be posed: the capture
 * count, the shiny count and the Pokédex percentage come from the registry, and the
 * battle count from the replay log. The shelf is simply their eight newest captures.
 *
 * Mensaje opens ChatApp (no conversation deep link yet); Ver colección is only offered
 * on your own page, where the Pokédex it leads to is yours.
 */
export function ProfileView({ handle, variant }: { handle: string; variant: "column" | "pane" }) {
  const t = useTranslations("rooker")
  const { exact, joinedAt } = useFormat()
  const uuid = useRookerUuid()
  const requireSignIn = useRequireSignIn()
  const openOverlay = usePaneStore((s) => s.openOverlay)
  const { data: profile, isLoading, isError } = useProfile(handle)
  const [tab, setTab] = useState<ProfileTab>("trinos")
  const posts = useProfilePosts(handle, tab)
  const items = useMemo(() => mergeById(posts.data?.pages), [posts.data])
  const { data: vitrina } = useVitrina(profile?.uuid, 8)
  const allPokemon = usePokemonStore((s) => s.allPokemon)
  const follow = useFollow()
  const { getStatus } = useGlobalPresence()

  const partnerName = useMemo(
    () => allPokemon.find((p) => p.dex === profile?.partnerPokemonId)?.name,
    [allPokemon, profile?.partnerPokemonId],
  )

  const inColumn = variant === "column"
  const title = t("profile.title")

  if (isLoading) {
    return (
      <div aria-busy="true" className={inColumn ? "rk-pane" : undefined}>
        {inColumn && <SubHeader title={title} back />}
        <Skeleton className="h-[8.125rem] rounded-none" />
        <div className="p-4">
          <Skeleton className="h-20 w-20 rounded-rk-head" />
        </div>
        <FeedSkeleton rows={3} />
      </div>
    )
  }

  if (isError || !profile) {
    return (
      <div>
        {inColumn && <SubHeader title={title} back />}
        <EmptyState
          icon="search"
          title={t("profile.notFound.title", { handle })}
          body={t("profile.notFound.body")}
        />
      </div>
    )
  }

  const isMe = uuid === profile.uuid
  const name = profile.displayName || profile.username
  // An institution's house account (Gobierno, Liga Boff) is not a trainer: no pokédex stats,
  // no shelf, no presence and no chat to open. The seal and the glyph avatar say what it is.
  const official = profile.institution != null
  const shelf = official ? [] : (vitrina ?? []).slice(0, 8)

  // The column is its own `rk-pane` size container too, so the pane's narrow rule
  // (`rkp-470`) also fits the column on a phone.
  return (
    <div className={inColumn ? "rk-pane" : undefined}>
      {inColumn && (
        <SubHeader
          title={name}
          subtitle={t("common.postsCount", { formatted: exact(profile.counts.posts), count: profile.counts.posts })}
          back
        />
      )}

      {/* The banner. Its tint is the partner's: a data-driven colour, so it is an
          inline-free gradient on the accent token rather than a per-Pokémon class. */}
      <div className="relative h-[8.125rem] overflow-hidden bg-gradient-to-br from-rk-accent/40 to-rk-card rkq-short:h-[5.5rem]">
        {profile.partnerPokemonId && (
          <div className="absolute -bottom-2 right-3 opacity-90">
            <Sprite dex={profile.partnerPokemonId} size={120} pixelated={false} alt={partnerName ?? ""} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-rk-bg/50" />
      </div>

      <div className="px-rk-x">
        <div className="-mt-9 flex items-end justify-between gap-3">
          <div className={cn("rounded-rk-head border-4", inColumn ? "border-rk-bg" : "border-rk-panel")}>
            <Avatar user={profile} size={80} ring={false} />
          </div>

          <div className="mb-1 flex flex-none gap-2">
            {isMe ? (
              <Button variant="neutral" onClick={() => openOverlay("editar")}>
                <Icon name="compose" size={16} />
                {t("editProfile.title")}
              </Button>
            ) : (
              <>
                {uuid && !official && (
                  <Link
                    href="/smartrotom/chatapp"
                    aria-label={t("profile.sendMessageAriaLabel")}
                    title={t("profile.sendMessage")}
                    className="grid h-10 w-10 place-items-center rounded-rk border border-rk-line-strong text-rk-fg transition-colors hover:bg-rk-elevated"
                  >
                    <Icon name="mail" size={17} />
                  </Link>
                )}
                <Button
                  variant={profile.isFollowedByMe ? "following" : "follow"}
                  onClick={() => requireSignIn("follow") && follow.mutate(profile.uuid)}
                  disabled={follow.isPending}
                  className="px-6"
                >
                  {profile.isFollowedByMe ? t("common.follow.following") : t("common.follow.follow")}
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="mt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="font-rk-display text-[1.375rem] font-extrabold leading-tight text-rk-fg">{name}</h2>
            {profile.isVerified && <Verified size={17} />}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[0.90625rem] text-rk-fg-muted">
            <span>@{profile.handle}</span>
            {profile.uuid && !official && <PresenceBadge status={getStatus(profile.uuid)} />}
          </div>

          {profile.bio && (
            <p className="mt-2.5 whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-rk-fg">{profile.bio}</p>
          )}

          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[0.84375rem] text-rk-fg-muted">
            {profile.link && (
              <a
                href={profile.link}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 text-rk-link hover:underline"
              >
                <Icon name="link" size={14} />
                {profile.link.replace(/^https?:\/\//, "")}
              </a>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Icon name="calendar" size={14} />
              {joinedAt(profile.createdAt)}
            </span>
            {profile.partnerPokemonId && partnerName && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name="star" size={14} />
                {t("profile.partner", { name: partnerName })}
              </span>
            )}
          </div>

          <div className="mt-2.5 flex gap-4 text-[0.875rem]">
            <span className="text-rk-fg-muted">
              <b className="text-rk-fg">{exact(profile.counts.following)}</b> {t("profile.countsFollowing")}
            </span>
            <span className="text-rk-fg-muted">
              <b className="text-rk-fg">{exact(profile.counts.followers)}</b> {t("profile.countsFollowers")}
            </span>
          </div>
        </div>

        {/* Derived from the registry and the replay log: never posed. */}
        {!official && (
          <div className="mt-3.5 grid grid-cols-4 gap-2 rkp-470:grid-cols-2">
            <StatPill value={exact(profile.stats.captures)} label={t("profile.stats.captures")} icon="plus" variant="accent" />
            <StatPill value={exact(profile.stats.battles)} label={t("profile.stats.battles")} icon="sword" variant="fuego" />
            <StatPill value={exact(profile.stats.shinies)} label={t("profile.stats.shinies")} icon="sparkle" variant="shiny" filled />
            <StatPill value={`${Math.round(profile.stats.dexPct)}%`} label={t("profile.stats.dex")} icon="trophy" variant="choque" filled />
          </div>
        )}

        {shelf.length > 0 && (
          <div className="mt-4">
            <SectionTitle
              icon="grid"
              title={t("profile.vitrinaTitle")}
              action={
                isMe ? (
                  <Link
                    href="/smartrotom/pokedex/entrada"
                    className="text-[0.8125rem] font-bold text-rk-link hover:underline"
                  >
                    {t("profile.viewCollection")}
                  </Link>
                ) : undefined
              }
            />
            <div className="mt-2 grid grid-cols-8 gap-1.5 rkp-470:grid-cols-4">
              {shelf.map((e, i) => (
                <DexTile key={`${e.dex}-${i}`} dex={e.dex} form={e.form} palette={e.palette} shiny={e.shiny} size={48} />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4">
        <SegTabs
          active={tab}
          onChange={setTab}
          label={t("profile.tabsLabel")}
          tabs={[
            { key: "trinos", label: t("profile.tabs.trinos") },
            { key: "capturas", label: t("profile.tabs.capturas") },
            { key: "combates", label: t("profile.tabs.combates") },
            { key: "media", label: t("profile.tabs.media") },
          ]}
        />
      </div>

      {posts.isLoading ? (
        <FeedSkeleton rows={3} />
      ) : posts.isError && !items.length ? (
        <EmptyState
          icon="close"
          title={t("feed.error.title")}
          body={t("feed.error.fallbackBody")}
          action={
            <Button variant="accent" onClick={() => posts.refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : items.length ? (
        <>
          {items.map((p, i) => (
            <PostCard key={p.id} post={p} last={i === items.length - 1 && !posts.hasNextPage} />
          ))}
          {posts.isFetchingNextPage && (
            <div aria-busy="true">
              <PostSkeleton />
            </div>
          )}
          {posts.hasNextPage && (
            <div className="p-5 text-center">
              <Button variant="neutral" onClick={() => posts.fetchNextPage()} loading={posts.isFetchingNextPage}>
                {t("feed.more")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          title={t("profile.noPosts.title")}
          body={isMe ? t("profile.noPosts.bodyMe") : t("profile.noPosts.bodyOther", { handle: profile.handle })}
        />
      )}
    </div>
  )
}
