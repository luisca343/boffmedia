"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, EmptyState, FeedSkeleton, PostSkeleton, SegTabs } from "./ui"
import { FollowRow } from "./FollowRow"
import { useFollowList, useProfile } from "../_hooks/queries"
import type { FollowListKind, RookerFollowListItem } from "../_types"

/**
 * Seguidores / Siguiendo of one profile, in the reading pane (`?p=l:<handle>:<tab>`, opened by
 * the two counts on the profile). The header already says whose list this is (`@handle`), so
 * the strip only names the two lists. Each row is a FollowRow carrying the READER's follow
 * state from the server, so someone the reader already follows says Siguiendo here too, and
 * pressing it unfollows. Paged by offset with «Ver más».
 *
 * The tab is local state seeded from the address: switching it does not push history entries
 * that Volver would have to walk back through.
 */
export function FollowListPane({ handle, tab: initial }: { handle: string; tab: FollowListKind }) {
  const t = useTranslations("rooker")
  const [tab, setTab] = useState<FollowListKind>(initial)
  const list = useFollowList(handle, tab)
  const { data: profile } = useProfile(handle)
  // One row per player: a follow made while the reader pages shifts the offset window.
  const items = useMemo(() => {
    const seen = new Set<string>()
    const out: RookerFollowListItem[] = []
    for (const page of list.data?.pages ?? []) {
      for (const u of page.items) {
        if (seen.has(u.uuid)) continue
        seen.add(u.uuid)
        out.push(u)
      }
    }
    return out
  }, [list.data])
  // The count on the profile is everyone; the list leaves out the players the reader blocked or
  // muted (and who blocked them). When the list has ended short of the count, say why.
  const total = profile ? (tab === "seguidores" ? profile.counts.followers : profile.counts.following) : 0
  const filteredOut = !list.isLoading && !list.hasNextPage && !list.isError && items.length < total

  return (
    <div>
      <SegTabs
        active={tab}
        onChange={setTab}
        label={t("followList.tabsLabel")}
        tabs={[
          { key: "seguidores", label: t("followList.tabs.seguidores") },
          { key: "siguiendo", label: t("followList.tabs.siguiendo") },
        ]}
      />

      {list.isLoading ? (
        <FeedSkeleton rows={4} />
      ) : list.isError && !items.length ? (
        <EmptyState
          icon="close"
          title={t("followList.error.title")}
          body={t("followList.error.body")}
          action={
            <Button variant="accent" onClick={() => list.refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : items.length ? (
        <>
          {items.map((u) => (
            <FollowRow key={u.uuid} user={u} isFollowing={u.isFollowing} />
          ))}
          {list.isFetchingNextPage && (
            <div aria-busy="true">
              <PostSkeleton />
            </div>
          )}
          {list.hasNextPage && (
            <div className="p-5 text-center">
              <Button variant="neutral" onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
                {t("followList.more")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon="users"
          title={t(`followList.empty.${tab}.title`)}
          body={t(`followList.empty.${tab}.body`, { handle })}
        />
      )}
      {filteredOut && (
        <p className="px-rk-x py-3 text-[0.8125rem] leading-snug text-rk-fg-muted">{t("followList.someHidden")}</p>
      )}
    </div>
  )
}
