"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { ApiErrorCode } from "@boffmedia/shared/error-codes"
import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI"
import { Avatar, Button, CharRing, Icon, Input, MAX_CHARS, Modal, Textarea, toast } from "./ui"
import { useComposeStore } from "../_stores/composeStore"
import { useCreatePost, useMe } from "../_hooks/queries"

/**
 * Writing a trino.
 *
 * Two composer types ship: **texto** and **media** (a URL — Rooker owns no upload
 * pipeline). Attaching a capture or a battle means picking a specific `rotom_pokedex` /
 * `rotom_replays` row, and the pickers for those are a screen each. The API already
 * takes `captureId` / `replayId`, so adding them later is additive — it does not change
 * the shape of anything already built.
 *
 * [deferred] **Encuesta** (polls) has no table at all and is not offered; a poll button
 * that silently posts plain text would be a lie. Registered in
 * docs/smartrotom/deferred/README.md.
 */
export function ComposeModal() {
  const t = useTranslations("rooker")
  const { open, replyTo, close } = useComposeStore()
  const { data: me } = useMe()
  const create = useCreatePost()

  const [text, setText] = useState("")
  const [mediaUrl, setMediaUrl] = useState("")
  const [showMedia, setShowMedia] = useState(false)
  const [banned, setBanned] = useState(false)
  const fieldRef = useRef<HTMLDivElement>(null)

  // A fresh dialog every time: reopening with the last draft still in it is how you
  // accidentally post a reply to the wrong trino.
  useEffect(() => {
    if (open) {
      setText("")
      setMediaUrl("")
      setShowMedia(false)
      setBanned(false)
      fieldRef.current?.querySelector("textarea")?.focus()
    }
  }, [open])

  const over = text.length > MAX_CHARS
  const empty = text.trim().length === 0 && !mediaUrl.trim()
  const blocked = over || empty || create.isPending

  const submit = () => {
    if (blocked) return
    setBanned(false)
    create.mutate(
      {
        text: text.trim() || undefined,
        type: mediaUrl.trim() ? "media" : "text",
        mediaUrl: mediaUrl.trim() || undefined,
        parentId: replyTo?.id,
      },
      {
        onSuccess: () => {
          close()
          toast(replyTo ? t("toast.replyPublished") : t("toast.postPublished"))
        },
        // A content ban is a state the player can read, not a glitch: say so next to
        // the draft (kept) instead of the generic failure toast.
        onError: (err) =>
          apiErrorCodeFrom(err) === ApiErrorCode.MODERATION_CONTENT_BANNED
            ? setBanned(true)
            : toast(userMessageFrom(err, t("toast.publishFailed"))),
      },
    )
  }

  return (
    <Modal open={open} onClose={close} label={replyTo ? t("compose.dialogTitle.reply") : t("compose.dialogTitle.new")}>
      <div className="flex items-center justify-between border-b border-rk-line px-3.5 py-3">
        <Button variant="ghost" size="sm" iconOnly onClick={close} aria-label={t("common.close")}>
          <Icon name="close" size={20} />
        </Button>
        {replyTo?.handle && (
          <span className="text-[0.84375rem] text-rk-fg-subtle">
            {t("compose.replyingToPrefix")} <span className="text-rk-accent-ink">@{replyTo.handle}</span>
          </span>
        )}
        <span className="w-8" />
      </div>

      <div className="px-4 py-3.5">
        <div className="flex gap-3">
          {me && (
            <Avatar
              user={{ uuid: me.uuid, username: me.username, partnerPokemonId: me.partnerPokemonId }}
              size={46}
            />
          )}
          <div ref={fieldRef} className="min-w-0 flex-1">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Ctrl/⌘+Enter posts — the shortcut every composer has, and the reason
                // the button is not the only way out of this dialog.
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit()
              }}
              rows={3}
              placeholder={replyTo ? t("compose.placeholder.reply") : t("compose.placeholder.new")}
              aria-label={replyTo ? t("compose.placeholder.reply") : t("compose.placeholder.new")}
              className="border-transparent bg-transparent px-2 text-[1.1875rem] leading-snug"
            />

            {banned && (
              <p role="alert" className="mt-2 px-2 text-[0.84375rem] text-rk-bad-ink">
                {t("compose.banned")}
              </p>
            )}

            {showMedia && (
              <Input
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder={t("compose.mediaPlaceholder")}
                aria-label={t("compose.mediaAriaLabel")}
                className="mt-2"
              />
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-rk-line px-4 py-3">
        <Button
          variant={showMedia ? "soft" : "ghost"}
          iconOnly
          onClick={() => setShowMedia((v) => !v)}
          aria-label={t("compose.attachImageAriaLabel")}
          aria-pressed={showMedia}
        >
          <Icon name="image" size={18} />
        </Button>

        <div className="flex items-center gap-3">
          {text.length > 0 && <CharRing count={text.length} />}
          <Button variant="accent" onClick={submit} disabled={blocked}>
            {create.isPending ? t("compose.pending") : replyTo ? t("post.actions.reply") : t("compose.submit")}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
