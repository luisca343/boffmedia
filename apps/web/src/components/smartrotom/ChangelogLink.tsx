"use client"

import Link from "next/link"
import { BookOpen } from "@boffmedia/ui"
import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"

import { SmartRotomBadge } from "@/components/smartrotom/ui"
import { NAV_ICON, NAV_ICON_BUTTON } from "@/components/smartrotom/chrome/NavButton"
import { SrTooltip } from "@/components/smartrotom/chrome/SrTooltip"
import { ChangelogService } from "@/services/api/boffmedia/changelogService"
import { useBoffSession } from "@/services/useBoffSession"

/** Permanent SmartRotom navigation entry. The feed itself is public; unread
 * state is only requested for a signed-in Boffmedia account. */
export function ChangelogLink() {
  const t = useTranslations("changelog")
  const { status } = useBoffSession()
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    if (status !== "authenticated") {
      setUnreadCount(0)
      return
    }
    let active = true
    let requestId = 0
    const currentRequest = ++requestId
    void ChangelogService.list("smartrotom", "web", "es").then((response) => {
      if (active && currentRequest === requestId && response.success) {
        setUnreadCount(response.data?.unreadCount ?? 0)
      }
    }).catch(() => undefined)
    const onSeen = () => {
      requestId++
      setUnreadCount(0)
    }
    window.addEventListener("boffmedia:changelog-seen", onSeen)
    return () => {
      active = false
      window.removeEventListener("boffmedia:changelog-seen", onSeen)
    }
  }, [status])

  const label = unreadCount > 0 ? t("openWithUnread", { count: unreadCount }) : t("open")

  return (
    <SrTooltip content={label}>
      <Link href="/smartrotom/changelog" aria-label={label} className={NAV_ICON_BUTTON}>
        <BookOpen size={20} strokeWidth={2} aria-hidden="true" className={NAV_ICON} />
        {unreadCount > 0 && (
          <SmartRotomBadge variant="accent" aria-hidden="true" className="absolute -right-1 -top-1 z-50 h-5 px-1.5">
            {unreadCount > 99 ? "99+" : unreadCount}
          </SmartRotomBadge>
        )}
      </Link>
    </SrTooltip>
  )
}
