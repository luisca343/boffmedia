"use client"

import { useTranslations } from "next-intl"
import {
  ActionBtn,
  Avatar,
  Button,
  EmptyState,
  FeedSkeleton,
  Icon,
  ReactionControl,
  ReactionSummary,
  RichText,
  Verified,
  toast,
} from "./ui"
import { PostCard, RetrinoAction } from "./PostCard"
import { PostMenu } from "./PostMenu"
import { CaptureCard } from "./cards/CaptureCard"
import { BattleCard } from "./cards/BattleCard"
import { MediaCard } from "./cards/MediaCard"
import { PlaceCard } from "./cards/PlaceCard"
import { PollCard } from "./cards/PollCard"
import { QuoteCard } from "./cards/QuoteCard"
import { useBookmark, useMe, usePost, useReact, useRookerUuid } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"
import { usePane } from "../_hooks/usePane"
import { useRequireSignIn } from "../_hooks/useRequireSignIn"
import { useComposeStore } from "../_stores/composeStore"
import { usePaneStore } from "../_stores/paneStore"
import { useRouter } from "next/navigation"

/**
 * One trino, opened in the reading pane.
 *
 * The focused post is deliberately NOT a `PostCard`: it is the same content at a
 * different rank — a bigger body, an absolute timestamp instead of "3 h", the reaction
 * *breakdown* instead of a single total, and an action row with no counts on it (the
 * counts have been promoted to their own row above). Replies below are ordinary
 * PostCards, because in the thread they are back to being timeline rows; opening one
 * pushes its thread onto the pane, and Volver walks back.
 *
 * A thread that cannot be read (deleted, moderated, a wrong id) says so in the pane
 * rather than showing an error code. A deleted trino whose replies survive is the one
 * exception: it stays a thread root as a tombstone, with the replies below it.
 */
export function ThreadPane({ id }: { id: number }) {
  const t = useTranslations("rooker")
  const router = useRouter()
  const { fmt, fullTime } = useFormat()
  const uuid = useRookerUuid()
  const requireSignIn = useRequireSignIn()
  const { data: me } = useMe()
  const { data, isLoading, isError } = usePost(id)
  const react = useReact()
  const bookmark = useBookmark()
  const { open, close } = usePane()
  const startReply = useComposeStore((s) => s.startReply)
  const openOverlay = usePaneStore((s) => s.openOverlay)

  if (isLoading) return <FeedSkeleton rows={3} />

  if (!isError && data && !data.post && data.deleted) {
    return (
      <div>
        <div className="flex items-start gap-3 border-b border-rk-line px-rk-x py-4">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-rk bg-rk-card text-rk-fg-muted">
            <Icon name="trash" size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="font-rk-display text-[1rem] font-extrabold leading-tight text-rk-fg">
              {t("thread.tombstone.title")}
            </h2>
            <p className="mt-0.5 text-[0.84375rem] text-rk-fg-muted">{t("thread.tombstone.body")}</p>
          </div>
        </div>
        <h3 className="flex items-center justify-between px-rk-x pb-1.5 pt-3 font-rk-display text-[0.8125rem] font-extrabold uppercase leading-none tracking-[.07em] text-rk-fg-muted">
          {t("thread.repliesTitle", { count: data.replies.length })}
        </h3>
        {data.replies.map((r, i) => (
          <PostCard key={r.id} post={r} last={i === data.replies.length - 1} />
        ))}
      </div>
    )
  }

  if (isError || !data?.post) {
    return (
      <EmptyState
        icon="close"
        title={t("post.notFound.title")}
        body={t("post.notFound.body")}
        action={
          <Button variant="neutral" onClick={close}>
            {t("post.notFound.back")}
          </Button>
        }
      />
    )
  }

  const { post, replies } = data
  const name = post.author.displayName || post.author.username
  const openProfile = (handle: string) => open({ kind: "profile", handle })
  const reply = () => {
    if (!requireSignIn("reply")) return
    startReply({ id: post.id, handle: post.author.handle })
    openOverlay("compose")
  }
  const toggleBookmark = () => {
    if (!requireSignIn("save")) return
    const saving = !post.me.bookmark
    bookmark.mutate(post.id, {
      onSuccess: () => {
        if (saving) {
          toast(t("toast.saved"), "success", 4200, {
            action: { label: t("toast.viewSaved"), onAction: () => router.push("/smartrotom/rooker/guardados") },
          })
        }
      },
    })
  }

  const attachment = post.capture ? (
    <CaptureCard data={post.capture} />
  ) : post.battle ? (
    <BattleCard data={post.battle} author={post.author} />
  ) : post.mediaUrl ? (
    <MediaCard url={post.mediaUrl} />
  ) : post.place ? (
    <PlaceCard place={post.place} />
  ) : post.poll ? (
    <PollCard postId={post.id} poll={post.poll} />
  ) : null

  return (
    <div>
      <article className="relative px-rk-x pb-1.5 pt-4">
        <div className="flex items-center gap-3">
          <Avatar
            user={post.author}
            size={48}
            onClick={post.author.handle ? () => openProfile(post.author.handle as string) : undefined}
          />
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="flex items-center gap-1.5">
              {post.author.handle ? (
                <button
                  type="button"
                  onClick={() => openProfile(post.author.handle as string)}
                  className="truncate font-bold text-rk-fg hover:underline"
                >
                  {name}
                </button>
              ) : (
                <span className="truncate font-bold text-rk-fg">{name}</span>
              )}
              {post.author.isVerified && <Verified size={15} />}
            </span>
            {post.author.handle && <span className="truncate text-[0.875rem] text-rk-fg-muted">@{post.author.handle}</span>}
          </div>
          <PostMenu
            postId={post.id}
            authorUuid={post.author.uuid}
            authorName={post.author.displayName || post.author.username}
            institution={post.author.institution}
            pinned={post.pinned}
            isReply={post.parentId != null}
          />
        </div>

        {post.parentId != null && (
          <button
            type="button"
            onClick={() => open({ kind: "thread", id: post.parentId as number })}
            className="mt-2.5 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-rk-link hover:underline"
          >
            {t("thread.viewParent")}
          </button>
        )}

        {post.text && (
          <div className="mt-3 text-[1.1875rem] leading-[1.4]">
            <RichText text={post.text} onMention={openProfile} />
          </div>
        )}
        {attachment && <div className="mt-3">{attachment}</div>}
        {post.quote && (
          <div className="mt-3">
            <QuoteCard quote={post.quote} />
          </div>
        )}

        <p className="mt-3 text-[0.84375rem] text-rk-fg-muted">{fullTime(post.createdAt)}</p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-rk-line py-3">
          <ReactionSummary reactions={post.counts.reactions} />
          <div className="flex gap-3.5 text-[0.8125rem] text-rk-fg-muted">
            <span>
              <b className="text-rk-fg">{fmt(post.counts.retrinos)}</b> {t("post.stats.retrinos")}
            </span>
            <span>
              <b className="text-rk-fg">{fmt(post.counts.replies)}</b> {t("post.stats.replies")}
            </span>
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between">
          <ActionBtn icon="reply" label={t("post.actions.reply")} variant="accent" onClick={reply} />
          <RetrinoAction post={post} showCount={false} placement="down" />
          <ReactionControl
            reactions={post.counts.reactions}
            mine={post.me.reaction}
            onReact={(type) => requireSignIn("react") && react.mutate({ id: post.id, type })}
            disabled={react.isPending}
          />
          <ActionBtn
            icon="bookmark"
            label={post.me.bookmark ? t("post.actions.unsave") : t("post.actions.save")}
            variant="accent"
            active={post.me.bookmark}
            disabled={bookmark.isPending}
            onClick={toggleBookmark}
          />
        </div>
      </article>

      {uuid && (
        <div className="flex items-center gap-2.5 border-y border-rk-line px-rk-x py-2.5">
          {me && (
            <Avatar user={{ uuid: me.uuid, username: me.username, partnerPokemonId: me.partnerPokemonId }} size={36} />
          )}
          <button
            type="button"
            onClick={reply}
            className="flex h-10 min-w-0 flex-1 items-center truncate rounded-rk border border-rk-line bg-rk-card px-3 text-left text-rk-fg-muted transition-colors hover:border-rk-line-strong hover:text-rk-fg"
          >
            <span className="truncate">{t("post.replyPrompt", { handle: post.author.handle ?? name })}</span>
          </button>
          <Button variant="accent" size="sm" onClick={reply}>
            {t("post.actions.reply")}
          </Button>
        </div>
      )}

      {replies.length ? (
        <>
          <h3 className="flex items-center justify-between px-rk-x pb-1.5 pt-3 font-rk-display text-[0.8125rem] font-extrabold uppercase leading-none tracking-[.07em] text-rk-fg-muted">
            {t("thread.repliesTitle", { count: replies.length })}
          </h3>
          {replies.map((r, i) => (
            <PostCard key={r.id} post={r} last={i === replies.length - 1} />
          ))}
        </>
      ) : (
        <p className="px-4 py-5 text-center text-[0.84375rem] text-rk-fg-subtle">{t("post.noReplies.title")}</p>
      )}
    </div>
  )
}
