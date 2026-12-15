"use client"

import Link from "next/link"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { CreateMessageDto } from "@boffmedia/shared"
import { ChatAppService } from "@/services/api/smartrotom/chatAppService"
import type { WpListing } from "../../_types/market.types"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { useWpUuid } from "../../_hooks/queries"
import { ListingWall } from "../ListingCard"
import { SellerAva } from "../detail/ListingDetail"
import { Button, Icon, Modal, ModalHead, Textarea } from "../ui"
import { buttonClasses } from "../ui/Button"

const MAX = 500

/**
 * «Preguntar»: a message to the other player, sent through ChatApp. `createChat` opens (or
 * returns) the direct chat between the two, then the text goes in as a normal message with
 * the listing's link at the end — the conversation lives in ChatApp from there. The dialog
 * is prefilled with a sentence naming the listing (or the deal) and the player may edit it.
 * A failed send keeps the text and says so; nothing is sent twice.
 */
export function AskSellerModal({
  other,
  listing,
  dealCode,
  onClose,
}: {
  other: { uuid: string; username: string }
  /** The listing the question is about: named in the prefill and linked at the end. */
  listing?: WpListing
  /** The deal the question is about, when asked from Tratos. */
  dealCode?: string
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  const me = useWpUuid()
  const name = listing ? (listing.mons[0]?.name ?? listing.items[0]?.name ?? listing.title) : ""
  const [text, setText] = useState(() =>
    listing
      ? t("ask.prefillListing", { name })
      : dealCode
        ? t("ask.prefillDeal", { code: dealCode })
        : t("ask.prefillGeneric"),
  )
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [sent, setSent] = useState(false)

  const send = async () => {
    const body = text.trim()
    if (!me || !body || sending) return
    setSending(true)
    setFailed(false)
    try {
      const created = (await ChatAppService.createChat({ player: me, users: [other.uuid], name: other.username })) as {
        success?: boolean
        data?: { chatId?: number; id?: number }
      }
      const chatId = created?.success ? (created.data?.chatId ?? created.data?.id) : undefined
      if (chatId == null) throw new Error("chat")
      const message = listing ? `${body}\n${window.location.origin}${MARKET_PATH}?anuncio=${listing.id}` : body
      const res = (await ChatAppService.createMessage(chatId, {
        message,
        uuid: me,
        type: CreateMessageDto.type.TEXT,
      })) as { success?: boolean } | undefined
      if (res?.success === false) throw new Error("message")
      setSent(true)
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <Modal label={t("ask.sentTitle")} onClose={onClose}>
        <div className="wp-dlg-body" style={{ paddingTop: 26, textAlign: "center", alignItems: "center" }}>
          <span className="wp-done-mark">
            <Icon name="check" size={34} stroke={2.5} />
          </span>
          <h2 className="wp-hd" style={{ fontSize: 22 }}>
            {t("ask.sentTitle")}
          </h2>
          <p className="wp-muted" style={{ textWrap: "pretty" }}>
            {t("ask.sentBody", { who: other.username })}
          </p>
        </div>
        <div className="wp-dlg-foot">
          <Button variant="neutral" onClick={onClose}>
            {t("ask.close")}
          </Button>
          <Link href="/smartrotom/chatapp" className={buttonClasses({ variant: "accent" })}>
            {t("ask.openChat")}
          </Link>
        </div>
      </Modal>
    )
  }

  return (
    <Modal label={t("ask.title", { who: other.username })} onClose={onClose}>
      <ModalHead title={t("ask.title", { who: other.username })} onClose={onClose} />
      <div className="wp-dlg-body">
        <div className="wp-row">
          <SellerAva seller={other} />
          <b className="wp-trunc wp-grow">{other.username}</b>
        </div>
        {listing && (
          <div className="wp-field">
            <span className="wp-lab">{t("ask.attached")}</span>
            <div className="wp-lrow">
              <ListingWall listing={listing} className="wp-thumb" />
              <b className="wp-trunc wp-grow">{name}</b>
            </div>
          </div>
        )}
        <label className="wp-field">
          <span className="wp-lab">{t("ask.messageLabel")}</span>
          <Textarea value={text} maxLength={MAX} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="wp-note">
          <Icon name="chat" size={18} className="wp-i" />
          <span>{t("ask.chatNote")}</span>
        </div>
        {failed && (
          <div className="wp-note wp-bad" role="alert">
            <Icon name="alert" size={18} className="wp-i" />
            <span>{t("ask.failed")}</span>
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="accent" loading={sending} disabled={!text.trim() || !me} onClick={() => void send()}>
          <Icon name="send" size={16} />
          {t("ask.send")}
        </Button>
      </div>
    </Modal>
  )
}
