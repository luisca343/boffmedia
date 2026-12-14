"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { ApiErrorCode } from "@boffmedia/shared/error-codes"
import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI"
import { cn } from "@/lib/utils"
import { Avatar, Button, CharRing, Icon, MAX_CHARS, PokeBall, Textarea, toast } from "./ui"
import { AttachmentPicker, type PickerKind } from "./AttachmentPicker"
import { MentionAutocomplete } from "./MentionAutocomplete"
import { CaptureCard } from "./cards/CaptureCard"
import { BattleCard } from "./cards/BattleCard"
import { useCreatePost, useHeldInstitutions, useMe, useOwnBan, usePost } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"
import { hasDraft, useComposeStore, type DraftAttachment } from "../_stores/composeStore"
import { usePaneStore } from "../_stores/paneStore"
import type { RookerInstitution } from "../_types"

/** The trino being answered, above the draft, so a reply is never written blind. */
function ParentPreview({ id }: { id: number }) {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const { data } = usePost(id)
  const post = data?.post
  if (!post) return null
  const name = post.author.displayName || post.author.username
  return (
    <div className="flex gap-3 px-rk-x pt-4">
      <div className="flex flex-none flex-col items-center">
        <Avatar user={post.author} size={40} />
        <span aria-hidden="true" className="mt-1.5 w-0.5 flex-1 rounded-full bg-rk-line-strong" />
      </div>
      <div className="min-w-0 flex-1 pb-3">
        <div className="flex min-w-0 items-baseline gap-1.5 text-[0.9375rem]">
          <b className="truncate text-rk-fg">{name}</b>
          {post.author.handle && <span className="truncate text-rk-fg-muted">@{post.author.handle}</span>}
          <span className="flex-none text-rk-fg-muted">· {relTime(post.createdAt)}</span>
        </div>
        {post.text && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-[0.9375rem] text-rk-fg">{post.text}</p>}
        {post.author.handle && (
          <p className="mt-1 text-[0.8125rem] text-rk-fg-muted">
            {t("compose.replyingToPrefix")} <span className="text-rk-link">@{post.author.handle}</span>
          </p>
        )}
      </div>
    </div>
  )
}

function AttachBtn({
  icon,
  label,
  on,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  on: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-rk px-3 text-[0.875rem] font-bold transition-colors",
        on ? "bg-rk-accent/15 text-rk-accent-ink" : "text-rk-fg-muted hover:bg-rk-elevated hover:text-rk-fg",
      )}
    >
      {icon}
      {label}
    </button>
  )
}

/**
 * Writing a trino, as the `compose` overlay of the reading pane (a full sheet when the
 * box is narrow). The words and the one attachment live in the compose store, so closing
 * the pane (or the connection dropping mid-publish) never loses them; they are cleared
 * only after a publish succeeds.
 *
 * An attachment is a capture or a battle picked from the reader's own records
 * (`AttachmentPicker`); there is no pasted-URL field, so what a trino shows is always
 * something that exists. A failed publish says so next to the Reintentar button and
 * leaves the draft as it was; a content ban says that instead of the generic message.
 *
 * Staff of an institution (Gobierno, Liga Boff) get «Publicar como» with themselves and the
 * institutions their roles hold. It is shown only when there is something to choose, and the
 * server re-checks the role, so it is a convenience, never the guard.
 */
export function Composer() {
  const t = useTranslations("rooker")
  const closeOverlay = usePaneStore((s) => s.closeOverlay)
  const text = useComposeStore((s) => s.text)
  const attachment = useComposeStore((s) => s.attachment)
  const replyTo = useComposeStore((s) => s.replyTo)
  const setText = useComposeStore((s) => s.setText)
  const setAttachment = useComposeStore((s) => s.setAttachment)
  const { data: me } = useMe()
  const create = useCreatePost()
  const held = useHeldInstitutions()
  const { fullTime } = useFormat()
  // «Sancionado»: known before the first try when the read answers; a 403 without it (the read
  // failed, or the ban landed since) still shows the generic message below.
  const { data: ownBan } = useOwnBan()
  const sanctioned = ownBan?.banned === true
  // The chosen voice; falls back to the reader when the held role went away (session change).
  const [chosen, setChosen] = useState<RookerInstitution | null>(null)
  const publishAs = chosen !== null && held.includes(chosen) ? chosen : null

  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [banned, setBanned] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const fieldWrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fieldWrap.current?.querySelector("textarea")?.focus()
  }, [])

  const over = text.length > MAX_CHARS
  const empty = !hasDraft({ text, attachment })
  const blocked = over || empty || create.isPending || sanctioned
  const failed = failure !== null

  const submit = () => {
    if (blocked) return
    setBanned(false)
    setFailure(null)
    create.mutate(
      {
        text: text.trim() || undefined,
        type: attachment ? (attachment.kind === "capture" ? "capture" : "battle") : "text",
        parentId: replyTo?.id,
        captureId: attachment?.kind === "capture" ? attachment.id : undefined,
        replayId: attachment?.kind === "battle" ? attachment.id : undefined,
        asInstitution: publishAs ?? undefined,
      },
      {
        onSuccess: () => {
          const replying = replyTo !== null
          useComposeStore.getState().reset()
          closeOverlay()
          toast(replying ? t("toast.replyPublished") : t("toast.postPublished"))
        },
        onError: (err) => {
          if (apiErrorCodeFrom(err) === ApiErrorCode.MODERATION_CONTENT_BANNED) setBanned(true)
          else setFailure(userMessageFrom(err, t("compose.publishFailed")))
        },
      },
    )
  }

  const pick = (a: DraftAttachment) => {
    setAttachment(a)
    setPicker(null)
  }

  const toggle = (kind: PickerKind) => setPicker((p) => (p === kind ? null : kind))
  const placeholder = replyTo ? t("compose.placeholder.reply") : t("compose.placeholder.new")

  return (
    <div className="flex min-h-full flex-col">
      {sanctioned && (
        <div role="alert" className="mx-rk-x mt-4 rounded-rk border border-rk-bad/50 bg-rk-bad/10 p-3.5">
          <p className="flex items-center gap-2 font-rk-display text-[1rem] font-extrabold text-rk-bad-ink">
            <Icon name="ban" size={18} />
            {t("compose.sanctioned.title")}
          </p>
          <p className="mt-1 text-[0.875rem] leading-snug text-rk-fg">
            {ownBan?.expiresAt
              ? t("compose.sanctioned.until", { date: fullTime(ownBan.expiresAt) })
              : t("compose.sanctioned.indefinite")}
          </p>
          {ownBan?.reason && (
            <p className="mt-1 text-[0.875rem] leading-snug text-rk-fg-muted">
              {t("compose.sanctioned.reason", { reason: ownBan.reason })}
            </p>
          )}
        </div>
      )}

      {replyTo && <ParentPreview id={replyTo.id} />}

      <div className="flex gap-3 px-rk-x pb-3 pt-4">
        {me && (
          <Avatar
            user={{
              uuid: me.uuid,
              username: publishAs ? t(`institution.${publishAs}`) : me.username,
              partnerPokemonId: publishAs ? null : me.partnerPokemonId,
              institution: publishAs,
            }}
            size={44}
          />
        )}
        <div ref={fieldWrap} className="relative min-w-0 flex-1">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl/Cmd+Enter publishes: the shortcut every composer has.
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit()
            }}
            rows={4}
            placeholder={placeholder}
            aria-label={placeholder}
            className="min-h-[7rem] border-transparent bg-transparent px-1.5 text-[1.1875rem] leading-snug"
          />
          <MentionAutocomplete fieldRef={fieldWrap} text={text} onChange={setText} />
          {banned && (
            <p role="alert" className="mt-1 px-1.5 text-[0.84375rem] text-rk-bad-ink">
              {t("compose.banned")}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-y border-rk-line px-2.5 py-1.5">
        <AttachBtn
          icon={<PokeBall size={17} />}
          label={t("compose.attach.capture")}
          on={picker === "capture"}
          onClick={() => toggle("capture")}
        />
        <AttachBtn
          icon={<Icon name="swords" size={17} />}
          label={t("compose.attach.battle")}
          on={picker === "battle"}
          onClick={() => toggle("battle")}
        />
      </div>

      {held.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-rk-line px-2.5 py-1.5">
          <span id="rk-publish-as" className="px-1.5 text-[0.8125rem] font-semibold text-rk-fg-muted">
            {t("compose.publishAs.label")}
          </span>
          <div role="group" aria-labelledby="rk-publish-as" className="flex flex-wrap gap-1">
            <AttachBtn
              icon={<Icon name="user" size={17} />}
              label={t("compose.publishAs.self")}
              on={publishAs === null}
              onClick={() => setChosen(null)}
            />
            {held.map((inst) => (
              <AttachBtn
                key={inst}
                icon={<Icon name={inst === "gobierno" ? "shield" : "trophy"} size={17} />}
                label={t(`institution.${inst}`)}
                on={publishAs === inst}
                onClick={() => setChosen(inst)}
              />
            ))}
          </div>
        </div>
      )}

      {picker && <AttachmentPicker kind={picker} selectedId={attachment?.kind === picker ? attachment.id : null} onPick={pick} />}

      {attachment && !picker && (
        <div className="px-rk-x py-3">
          <div className="relative">
            <AttachmentPreview attachment={attachment} />
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label={t("compose.attach.remove")}
              className="absolute right-2 top-2 z-[3] grid h-8 w-8 place-items-center rounded-full border border-rk-line-strong bg-rk-panel text-rk-fg transition-colors hover:bg-rk-elevated"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1" />

      <div className="sticky bottom-0 flex flex-none items-center gap-3 border-t border-rk-line bg-rk-panel px-rk-x py-3">
        <CharRing count={text.length} />
        <p
          role={failed ? "alert" : "status"}
          className={cn("min-w-0 flex-1 text-[0.8125rem] leading-snug", failed ? "text-rk-bad-ink" : "text-rk-fg-muted")}
        >
          {failed ? failure : hasDraft({ text, attachment }) ? t("compose.draftSaved") : null}
        </p>
        <Button variant="accent" onClick={submit} disabled={blocked} loading={create.isPending}>
          {create.isPending ? t("compose.pending") : failed ? t("common.retry") : replyTo ? t("post.actions.reply") : t("compose.submit")}
        </Button>
      </div>
    </div>
  )
}

/** The picked row drawn as it will look in the nido, reusing the same cards. */
function AttachmentPreview({ attachment }: { attachment: DraftAttachment }) {
  const { data: me } = useMe()
  if (attachment.kind === "capture") {
    return (
      <CaptureCard
        data={{
          pokemonId: attachment.pokemonId,
          formId: attachment.form,
          paletteId: attachment.palette,
          shiny: attachment.shiny,
          caughtAt: null,
        }}
      />
    )
  }
  if (!me) return null
  return (
    <BattleCard
      data={{
        replayId: attachment.id,
        side1: attachment.side1,
        side2: attachment.side2,
        winner: attachment.winner,
        createdAt: attachment.createdAt,
      }}
      author={{
        uuid: me.uuid,
        username: me.username,
        displayName: me.displayName,
        handle: me.handle,
        partnerPokemonId: me.partnerPokemonId,
        isVerified: false,
        institution: null,
      }}
    />
  )
}
