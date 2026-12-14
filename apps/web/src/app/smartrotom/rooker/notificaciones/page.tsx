"use client"

import { useMemo } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, EmptyState, FeedSkeleton, Icon, PostSkeleton, SubHeader } from "../_components/ui"
import { useMarkNotificationRead, useNotifications, useRookerUuid } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"
import { mergeById } from "../_utils/pages"
import { notifLink } from "../_utils/notifLink"

/**
 * The notification inbox.
 *
 * There is no Rooker notifications table: `rotom_notifications` was already generic (a
 * free-form `type`, a title, a body and a deep `link`), so Rooker writes rows into it
 * with `type = 'rooker'` and reads them back filtered. That is why a reply, a reaction
 * and a follow all arrive through one path, and why nothing had to be duplicated.
 *
 * The row's glyph is inferred from the link it carries rather than from a stored kind,
 * because the notification layer has no notion of Rooker's verbs: a notification that
 * points at a trino is about a trino, and one that points at a profile is about a follow.
 *
 * Opening the screen always refetches (there is no live push). Opening a row marks it
 * read and goes where it points: a trino opens in the reading pane over this column, a
 * profile is its own column.
 */
function glyphFor(link: string | null) {
  if (link?.includes("/trino/")) return { icon: "reply" as const, tone: "text-rk-accent-ink", wash: "bg-rk-accent/15" }
  return { icon: "users" as const, tone: "text-rk-ok-ink", wash: "bg-rk-rt/15" }
}

export default function NotificacionesPage() {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const uuid = useRookerUuid()
  const pathname = usePathname()
  const feed = useNotifications()
  const markRead = useMarkNotificationRead()
  const notifications = useMemo(() => mergeById(feed.data?.pages), [feed.data])

  if (!uuid) {
    return (
      <div>
        <SubHeader title={t("notifications.title")} />
        <EmptyState icon="bell" title={t("common.loginRequiredTitle")} body={t("notifications.loggedOutBody")} />
      </div>
    )
  }

  return (
    <div>
      <SubHeader title={t("notifications.title")} />

      {feed.isLoading ? (
        <FeedSkeleton rows={4} />
      ) : feed.isError && !notifications.length ? (
        <EmptyState
          icon="close"
          title={t("notifications.error.title")}
          body={t("feed.error.fallbackBody")}
          action={
            <Button variant="accent" onClick={() => feed.refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : notifications.length ? (
        <>
          <ul>
            {notifications.map((n) => {
              const g = glyphFor(n.link)
              const unread = !n.isRead
              const body = (
                <div
                  className={cn(
                    "relative flex gap-3 border-b border-rk-line px-rk-x py-3.5 transition-colors hover:bg-rk-elevated",
                    unread && "bg-rk-accent/[.07]",
                  )}
                >
                  <span className={cn("grid h-8 w-8 flex-none place-items-center rounded-rk-head", g.wash)}>
                    <Icon name={g.icon} size={17} className={g.tone} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.9375rem] leading-snug text-rk-fg">
                      <span className={unread ? "font-bold" : "font-semibold"}>{n.title}</span>
                      <span className="text-rk-fg-muted"> · {relTime(n.createdAt)}</span>
                    </div>
                    {n.body && <p className="mt-0.5 line-clamp-2 text-[0.875rem] text-rk-fg-muted">{n.body}</p>}
                  </div>
                  {unread && (
                    <span
                      role="img"
                      aria-label={t("notifications.unread")}
                      className="mt-1.5 h-2 w-2 flex-none rounded-full bg-rk-accent"
                    />
                  )}
                </div>
              )

              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link
                      href={notifLink(n.link, pathname)}
                      onClick={() => unread && markRead.mutate(n.id)}
                      className="block"
                    >
                      {body}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => unread && markRead.mutate(n.id)} className="block w-full text-left">
                      {body}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {feed.isFetchingNextPage && (
            <div aria-busy="true">
              <PostSkeleton />
            </div>
          )}
          {feed.hasNextPage && (
            <div className="p-5 text-center">
              <Button variant="neutral" onClick={() => feed.fetchNextPage()} loading={feed.isFetchingNextPage}>
                {t("notifications.more")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <EmptyState icon="bell" title={t("notifications.empty.title")} body={t("notifications.empty.body")} />
      )}
    </div>
  )
}
