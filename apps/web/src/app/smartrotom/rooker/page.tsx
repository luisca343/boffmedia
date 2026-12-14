"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, EmptyState, FeedSkeleton, Icon, PokeBall, PostSkeleton, SegTabs } from "./_components/ui"
import { PostCard } from "./_components/PostCard"
import { ComposeInline } from "./_components/ComposeInline"
import { NewTrinosBar } from "./_components/NewTrinosBar"
import { useFeed, useRookerUuid } from "./_hooks/queries"
import { useRequireSignIn } from "./_hooks/useRequireSignIn"
import { useComposeStore } from "./_stores/composeStore"
import { useNidoStore } from "./_stores/nidoStore"
import { usePaneStore } from "./_stores/paneStore"
import { mergeById } from "./_utils/pages"
import type { FeedChip, FeedTab } from "./_types"

/**
 * The nido: the public timeline. Two tabs (Todo el nido, Siguiendo) and four type chips
 * (Todo, Capturas, Combates, Fotos) over one infinite list. The tab and the chip live in
 * the nido store, so opening a pane or visiting another column and coming back leaves
 * the reader where they were.
 *
 * The feed genuinely starts empty — Rooker ships with no fabricated trinos, because a
 * social network seeded with fake posts is a demo, not a product. So every empty state
 * is a first-class screen and says what to do next. When the box is short and wide
 * (the Minecraft window) the tabs and the chips share one row.
 *
 * «N trinos nuevos» hangs from the sticky header (NewTrinosBar), over the top of the list,
 * so trinos that arrive while the reader is looking never move what they are aiming at. The
 * feed does not refetch on window focus for the same reason: the bar asks the server and the
 * reader decides. Reintentar refetches the feed, which moves the bar's `since` and re-checks it.
 */
export default function RookerFeedPage() {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const requireSignIn = useRequireSignIn()
  const tab = useNidoStore((s) => s.tab)
  const chip = useNidoStore((s) => s.chip)
  const setTab = useNidoStore((s) => s.setTab)
  const setChip = useNidoStore((s) => s.setChip)
  const startNew = useComposeStore((s) => s.startNew)
  const openOverlay = usePaneStore((s) => s.openOverlay)

  // The sticky header is one row in the short in-game layout and two otherwise, so its
  // height is measured: the «N trinos nuevos» anchor pins right under it once scrolled.
  const headRef = useRef<HTMLDivElement>(null)
  const [headH, setHeadH] = useState(0)
  useEffect(() => {
    const el = headRef.current
    if (!el) return
    const measure = () => setHeadH(el.offsetHeight)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const feed = useFeed(tab, chip)
  const posts = useMemo(() => mergeById(feed.data?.pages), [feed.data])

  const tabs: { key: FeedTab; label: string }[] = [
    { key: "parati", label: t("feed.tabs.todo") },
    { key: "siguiendo", label: t("feed.tabs.siguiendo") },
  ]
  const chips: { key: FeedChip; label: string; icon: React.ReactNode }[] = [
    { key: "todo", label: t("feed.chips.todo"), icon: <Icon name="home" size={16} /> },
    { key: "capture", label: t("feed.chips.capturas"), icon: <PokeBall size={16} /> },
    { key: "battle", label: t("feed.chips.combates"), icon: <Icon name="swords" size={16} /> },
    { key: "media", label: t("feed.chips.fotos"), icon: <Icon name="image" size={16} /> },
  ]

  let body: React.ReactNode
  if (feed.isLoading) {
    body = <FeedSkeleton />
  } else if (feed.isError && !posts.length) {
    body = (
      <EmptyState
        icon="close"
        title={t("feed.error.title")}
        body={t("feed.error.fallbackBody")}
        action={
          <Button variant="accent" onClick={() => feed.refetch()}>
            {t("common.retry")}
          </Button>
        }
      />
    )
  } else if (!posts.length) {
    body =
      tab === "siguiendo" ? (
        <EmptyState
          icon="users"
          title={t("feed.emptyFollowing.title")}
          body={t("feed.emptyFollowing.body")}
          action={
            <Link
              href="/smartrotom/rooker/buscar"
              className="inline-flex h-10 items-center rounded-rk border border-rk-line-strong px-4 text-[0.875rem] font-bold text-rk-fg transition-colors hover:bg-rk-elevated"
            >
              {t("feed.emptyFollowing.cta")}
            </Link>
          }
        />
      ) : chip !== "todo" ? (
        <EmptyState title={t("feed.emptyChip.title")} body={t("feed.emptyChip.body")} />
      ) : (
        <EmptyState
          title={t("feed.emptyForYou.title")}
          body={uuid ? t("feed.emptyForYou.bodyLoggedIn") : t("feed.emptyForYou.bodyLoggedOut")}
          action={
            uuid ? (
              <Button
                variant="accent"
                onClick={() => {
                  if (!requireSignIn("post")) return
                  startNew()
                  openOverlay("compose")
                }}
              >
                {t("feed.emptyForYou.cta")}
              </Button>
            ) : undefined
          }
        />
      )
  } else {
    body = (
      <>
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
        {feed.isFetchingNextPage && (
          <div aria-busy="true">
            <PostSkeleton />
            <PostSkeleton />
          </div>
        )}
        {feed.hasNextPage ? (
          <div className="p-5 text-center">
            <Button variant="neutral" onClick={() => feed.fetchNextPage()} loading={feed.isFetchingNextPage}>
              {t("feed.more")}
            </Button>
          </div>
        ) : (
          <p className="p-5 text-center text-[0.84375rem] text-rk-fg-subtle">{t("feed.endOfFeed")}</p>
        )}
      </>
    )
  }

  return (
    <div>
      <div
        ref={headRef}
        className={cn(
          "sticky top-0 z-20 border-b border-rk-line bg-rk-nav backdrop-blur-md",
          "rkq-short:flex rkq-short:items-center",
        )}
      >
        <SegTabs
          tabs={tabs}
          active={tab}
          onChange={setTab}
          large
          label={t("feed.tabsLabel")}
          className="static border-b-0 bg-transparent backdrop-blur-none"
        />
        <SegTabs
          variant="chips"
          label={t("feed.chipsLabel")}
          tabs={chips}
          active={chip}
          onChange={setChip}
          className="px-rk-x py-2.5 rkq-short:flex-1 rkq-short:flex-nowrap rkq-short:justify-end rkq-short:overflow-hidden rkq-short:py-1.5"
        />
      </div>

      <ComposeInline />
      {/* Zero-height sticky anchor above the cards (their action rows are z-10) and below the
          header (z-20): the bar overlays the list (never pushes it) and, at the
          top of the nido, sits under the compose row instead of covering it. */}
      <div className="sticky z-[15] h-0" style={{ top: headH }}>
        <NewTrinosBar tab={tab} chip={chip} />
      </div>
      {body}
    </div>
  )
}
