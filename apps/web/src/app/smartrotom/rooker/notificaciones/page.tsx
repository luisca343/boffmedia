"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, EmptyState, FeedSkeleton, Icon, PostSkeleton, SegTabs, SubHeader, type IconName } from "../_components/ui"
import { useMarkNotificationsRead, useNotifications, useRookerUuid } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"
import { groupKey, mergeNotifications, notifHref, whoArgs } from "../_utils/notifGroup"
import { notifLink } from "../_utils/notifLink"
import type { NotificationTab, RookerNotification, RookerNotificationKind } from "../_types"

/**
 * The notification inbox.
 *
 * Rooker's notifications are rows of the generic `rotom_notifications` table (so the Rotom
 * bell keeps working) plus a ref saying what each one is about. The server turns that into
 * rows: every reaction (or retrino) on one trino is ONE row «A, B y 3 más reaccionaron a tu
 * trino», a reply, a mention or a follow stands alone, and a notification written before
 * the refs existed comes back as `legacy` with its stored text. Todas, Menciones and
 * Respuestas are filtered on the server too.
 *
 * Opening the screen always refetches (there is no live push). Opening a row marks the
 * notifications behind it read and goes where it points: a trino opens in the reading pane
 * over this column, a profile is its own column. «Marcar todas como leídas» marks only
 * Rooker's rows; whatever other apps put in the bell stays unread.
 */
const GLYPH: Record<RookerNotificationKind, { icon: IconName; tone: string; wash: string }> = {
  reaction: { icon: "heart", tone: "text-rk-bad-ink", wash: "bg-rk-bad/15" },
  retrino: { icon: "retrino", tone: "text-rk-ok-ink", wash: "bg-rk-rt/15" },
  reply: { icon: "reply", tone: "text-rk-accent-ink", wash: "bg-rk-accent/15" },
  mention: { icon: "user", tone: "text-rk-accent-ink", wash: "bg-rk-accent/15" },
  follow: { icon: "users", tone: "text-rk-ok-ink", wash: "bg-rk-rt/15" },
  legacy: { icon: "bell", tone: "text-rk-fg-muted", wash: "bg-rk-elevated" },
}

const TABS: NotificationTab[] = ["todas", "menciones", "respuestas"]

/** The sentence of a row: «<b>A, B y 3 más</b> reaccionaron a tu trino», or the stored title of a legacy row. */
function RowTitle({ n, unread }: { n: RookerNotification; unread: boolean }) {
  const t = useTranslations("rooker")
  if (n.kind === "legacy") return <span className={unread ? "font-bold" : "font-semibold"}>{n.title}</span>
  const who = whoArgs(n)
  return (
    <span className={unread ? "font-semibold" : undefined}>
      {t.rich(`notifications.row.${n.kind}`, {
        who: t("notifications.who", who),
        count: who.count,
        b: (chunks) => <b className={unread ? "font-extrabold" : "font-bold"}>{chunks}</b>,
      })}
    </span>
  )
}

export default function NotificacionesPage() {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const uuid = useRookerUuid()
  const pathname = usePathname()
  const [tab, setTab] = useState<NotificationTab>("todas")
  const feed = useNotifications(tab)
  const markRead = useMarkNotificationsRead()
  const rows = useMemo(() => mergeNotifications(feed.data?.pages), [feed.data])
  const unread = feed.data?.pages[0]?.unread ?? 0

  if (!uuid) {
    return (
      <div>
        <SubHeader title={t("notifications.title")} />
        <EmptyState icon="bell" title={t("common.loginRequiredTitle")} body={t("notifications.loggedOutBody")} />
      </div>
    )
  }

  const open = (n: RookerNotification) => {
    if (!n.isRead) markRead.mutate(n.ids)
  }

  return (
    <div>
      <SubHeader
        title={t("notifications.title")}
        right={
          unread > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => markRead.mutate(undefined)} loading={markRead.isPending && !markRead.variables}>
              {t("notifications.markAll")}
            </Button>
          ) : undefined
        }
      />

      <SegTabs
        variant="chips"
        label={t("notifications.tabsLabel")}
        tabs={TABS.map((key) => ({ key, label: t(`notifications.tabs.${key}`) }))}
        active={tab}
        onChange={setTab}
        className="px-rk-x py-2.5"
      />

      {feed.isLoading ? (
        <FeedSkeleton rows={4} />
      ) : feed.isError && !rows.length ? (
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
      ) : rows.length ? (
        <>
          <ul>
            {rows.map((n) => {
              const g = GLYPH[n.kind]
              const isUnread = !n.isRead
              const raw = notifHref(n, pathname)
              const href = n.kind === "legacy" && raw ? notifLink(raw, pathname) : raw
              const preview = n.kind === "legacy" || n.kind === "reply" || n.kind === "mention" ? n.body : null
              const content = (
                <div
                  className={cn(
                    "relative flex gap-3 border-b border-rk-line px-rk-x py-3.5 transition-colors hover:bg-rk-elevated",
                    isUnread && "bg-rk-accent/[.07]",
                  )}
                >
                  <span className={cn("grid h-8 w-8 flex-none place-items-center rounded-rk-head", g.wash)}>
                    <Icon name={g.icon} size={17} className={g.tone} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.9375rem] leading-snug text-rk-fg">
                      <RowTitle n={n} unread={isUnread} />
                      <span className="text-rk-fg-muted"> · {relTime(n.createdAt)}</span>
                    </div>
                    {preview && <p className="mt-0.5 line-clamp-2 text-[0.875rem] text-rk-fg-muted">{preview}</p>}
                  </div>
                  {isUnread && (
                    <span
                      role="img"
                      aria-label={t("notifications.unread")}
                      className="mt-1.5 h-2 w-2 flex-none rounded-full bg-rk-accent"
                    />
                  )}
                </div>
              )
              const key = groupKey(n)

              return (
                <li key={key}>
                  {href ? (
                    <Link href={href} onClick={() => open(n)} className="block">
                      {content}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => open(n)} className="block w-full text-left">
                      {content}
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
        <EmptyState
          icon="bell"
          title={t(`notifications.empty.${tab}.title`)}
          body={t(`notifications.empty.${tab}.body`)}
        />
      )}
    </div>
  )
}
