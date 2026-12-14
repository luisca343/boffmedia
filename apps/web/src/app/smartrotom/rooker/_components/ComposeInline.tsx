"use client"

import { useTranslations } from "next-intl"
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid"
import { Avatar } from "./ui"
import { useMe, useRookerUuid } from "../_hooks/queries"
import { useRequireSignIn } from "../_hooks/useRequireSignIn"
import { hasDraft, useComposeStore } from "../_stores/composeStore"
import { usePaneStore } from "../_stores/paneStore"

/**
 * The one-line composer bar at the top of the nido. It writes nothing itself: it is the
 * doorway into the composer, the only place a trino is written, so there is a single
 * draft, a single counter and a single submit path. A leftover draft is flagged on the
 * bar ("Borrador") so closing the composer never feels like losing it.
 *
 * A guest sees the bar too (the nido is public) and gets the sign-in toast on press.
 */
export function ComposeInline() {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const username = useRotomUsername()
  const { data: me } = useMe()
  const requireSignIn = useRequireSignIn()
  const startNew = useComposeStore((s) => s.startNew)
  const text = useComposeStore((s) => s.text)
  const attachment = useComposeStore((s) => s.attachment)
  const openOverlay = usePaneStore((s) => s.openOverlay)

  const user = me
    ? { uuid: me.uuid, username: me.username, partnerPokemonId: me.partnerPokemonId }
    : uuid
      ? { uuid, username: username ?? "", partnerPokemonId: null }
      : null
  const name = me?.displayName || me?.username || username || ""
  const draft = hasDraft({ text, attachment })

  return (
    <div className="flex items-center gap-3 border-b border-rk-line px-rk-x py-3">
      {user && <Avatar user={user} size={44} />}
      <button
        type="button"
        onClick={() => {
          if (!requireSignIn("post")) return
          startNew()
          openOverlay("compose")
        }}
        className="flex h-[2.625rem] min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap rounded-rk border border-rk-line bg-rk-card px-3.5 text-left text-rk-fg-muted transition-colors hover:border-rk-line-strong hover:text-rk-fg"
      >
        {draft && <b className="mr-1.5 flex-none font-bold text-rk-accent-ink">{t("compose.draft")}</b>}
        <span className="min-w-0 truncate">
          {user ? t("compose.inlinePlaceholder", { name }) : t("compose.guestPlaceholder")}
        </span>
      </button>
    </div>
  )
}
