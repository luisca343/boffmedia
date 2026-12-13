"use client"

import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { NotificationsService } from "@/services/api/smartrotom/notificationsService"
import { rotomGETOrThrow, userMessageFrom } from "@/services/boffAPI"
import { gobKeys } from "../../_hooks/queries"
import { Icon } from "../boletin"
import { useShell } from "./ShellContext"

/** Notices the panel lists. The platform inbox is paged; the newest page is all a bell needs. */
const PAGE = 20

/**
 * The masthead bell: the player's own notices, newest first, from the platform inbox (the same
 * table every SmartRotom app writes to; Gobierno's carry type `gobierno` and a link to the exact
 * screen). The badge is the server's unread count, so it survives a reload. Opening a notice marks
 * it read and goes to its link; «Marcar todo como leído» clears the badge. New notices arrive over
 * the `notification:new` socket event, which useGobiernoSockets turns into an invalidation of
 * `gobKeys.bell`: this component never touches the socket itself.
 */
export function BellPanel() {
  const t = useTranslations("boletin.shell.bell")
  const { timeAgo } = useFormat()
  const uuid = useRotomUuid()
  const router = useRouter()
  const qc = useQueryClient()
  const shell = useShell()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  const unreadQuery = useQuery({
    queryKey: gobKeys.bellUnread(uuid),
    enabled: Boolean(uuid),
    staleTime: 30_000,
    queryFn: () => rotomGETOrThrow<{ count: number }>(`/notifications/unread-count?uuid=${encodeURIComponent(uuid ?? "")}`),
  })
  const listQuery = useQuery({
    queryKey: gobKeys.bellList(uuid),
    enabled: Boolean(uuid) && open,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await NotificationsService.getNotifications(uuid ?? "", PAGE, 0)
      if (!res.data) throw new Error("notifications unavailable")
      return res.data.items
    },
  })

  const items = listQuery.data ?? []
  // The server count is the truth; the list only fills in when the panel is open.
  const unread = unreadQuery.data?.count ?? 0

  const refresh = () => qc.invalidateQueries({ queryKey: gobKeys.bell })
  const markRead = useMutation({
    mutationFn: async (id: number) => {
      const res = await NotificationsService.markNotificationRead(id, uuid ?? "")
      if (res.statusCode >= 400) throw new Error("mark read failed")
    },
    onSettled: refresh,
  })
  const markAll = useMutation({
    mutationFn: async () => {
      const res = await NotificationsService.markAllNotificationsRead(uuid ?? "")
      if (res.statusCode >= 400) throw new Error("mark all read failed")
    },
    onSuccess: refresh,
    onError: (e) => shell.flash(userMessageFrom(e, t("markFailed"))),
  })

  const close = () => {
    setOpen(false)
    button.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  const openNotice = (n: (typeof items)[number]) => {
    if (!n.isRead) markRead.mutate(n.id)
    setOpen(false)
    if (n.link) router.push(n.link)
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="bell"
        aria-label={unread > 0 ? t("unread", { count: unread }) : t("title")}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" />
        {unread > 0 && <span className="n">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <>
          <button type="button" className="notif-x" aria-label={t("close")} onClick={close} tabIndex={-1} />
          <section className="notif" aria-label={t("title")}>
            <div className="nh">
              <span className="h3 grow">{t("title")}</span>
              {unread > 0 && (
                <button type="button" className="plink" style={{ fontSize: 13 }} disabled={markAll.isPending} onClick={() => markAll.mutate()}>
                  {t("markAll")}
                </button>
              )}
            </div>
            {listQuery.isLoading ? (
              <div className="ne">
                <p className="mut">{t("loading")}</p>
              </div>
            ) : listQuery.isError ? (
              <div className="ne">
                <p className="b">{t("loadFailed")}</p>
                <button type="button" className="plink" onClick={() => void listQuery.refetch()}>
                  {t("retry")}
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="ne">
                <p className="b">{t("emptyTitle")}</p>
                <p className="mut">{t("emptyBody")}</p>
              </div>
            ) : (
              items.map((n) => (
                <button key={n.id} type="button" className="ni" onClick={() => openNotice(n)}>
                  <span className={n.isRead ? "dot off" : "dot"} aria-hidden="true" />
                  <span className="grow">
                    <span className="t">
                      {n.isRead ? "" : <span className="sr-only">{t("unreadMark")} </span>}
                      {n.title}
                    </span>
                    <span className="s">{n.body ? `${timeAgo(n.createdAt)} · ${n.body}` : timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              ))
            )}
          </section>
        </>
      )}
    </>
  )
}
