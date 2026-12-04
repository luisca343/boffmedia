"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Badge, Button, ConfirmDialog, Empty, ErrorState, Icon, IconButton, Spinner } from "@boffmedia/ui"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"
import { Byline, fmtNum, ForumComposer, ForumMarkdown } from "@/components/boffmedia/ui/community"
import { useForumThread } from "@/hooks/forum/useForumThread"
import { useForumThreadPosts } from "@/hooks/forum/useForumThreadPosts"
import { useVoteThread } from "@/hooks/forum/useVoteThread"
import { useSetPinned } from "@/hooks/forum/useSetPinned"
import { useSetLocked } from "@/hooks/forum/useSetLocked"
import { useSolveThread } from "@/hooks/forum/useSolveThread"
import { useCreatePost } from "@/hooks/forum/useCreatePost"
import { useEditPost } from "@/hooks/forum/useEditPost"
import { useDeletePost } from "@/hooks/forum/useDeletePost"
import { useBoffSession } from "@/services/useBoffSession"
import { ReportButton } from "@/components/shared/moderation/ReportButton"
import { toAuthor } from "../../../_lib/adapters"

function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2.5 border border-solid border-bad bg-bad-soft py-2.5 px-3.5 font-mono text-12 font-medium text-bad cut-tag cut-tag-edge [--cut-line:var(--bad)]">
      {children}
    </p>
  )
}

export function ForumThreadView({ threadId, cat }: { threadId: number; cat: string }) {
  const t = useTranslations("foro.thread")
  const router = useRouter()
  const [now] = React.useState(() => new Date())

  // Vote is server-response-driven: null until the caller toggles, then it holds
  // the { voted, votes } the API returns (there is no separate hasVoted read).
  const [voteState, setVoteState] = React.useState<{ voted: boolean; votes: number } | null>(null)
  const [editingId, setEditingId] = React.useState<number | null>(null)
  const [replyKey, setReplyKey] = React.useState(0)
  // Holds the post awaiting confirmation, so the dialog knows what it is about
  // to delete and no row has to keep state of its own.
  //
  // Declared HERE, with the other hooks, and not beside its handlers further
  // down: two early returns for the loading and not-found states sit between
  // the two points, so a render that took either branch skipped this hook and
  // React saw a different hook order on the next render. It is the kind of
  // fault that shows up as unrelated state appearing in the wrong place.
  const [pendingDelete, setPendingDelete] = React.useState<number | null>(null)

  const { session, status, isBoffAdmin } = useBoffSession()
  const loggedIn = status === "authenticated"
  const admin = isBoffAdmin()
  const currentUserId = session?.user?.id

  const { thread, isLoading: threadLoading, error: threadError, notFound: threadNotFound, refetch: refetchThread } = useForumThread(threadId)
  const {
    posts: items,
    total,
    isLoading: postsLoading,
    error: postsError,
    refetch: refetchPosts,
    hasMore: hasMorePosts,
    isLoadingMore: loadingMorePosts,
    loadMore: loadMorePosts,
  } = useForumThreadPosts(threadId)

  const { voteThread, isSubmitting: voting } = useVoteThread()
  const { setPinned, isSubmitting: pinning } = useSetPinned()
  const { setLocked, isSubmitting: locking } = useSetLocked()
  const { solveThread, isSubmitting: solving } = useSolveThread()
  const { createPost, isSubmitting: replying, error: replyError } = useCreatePost()
  const { editPost, isSubmitting: editing, error: editError, setError: setEditError } = useEditPost()
  const { deletePost } = useDeletePost()

  if (threadLoading) {
    return (
      <PageFrame className="grid min-h-[60vh] place-items-center">
        <Spinner />
      </PageFrame>
    )
  }

  if (threadError && !threadNotFound) {
    return (
      <PageFrame>
        <ErrorState title={t("loadError")} onRetry={() => refetchThread()}>
          <Button variant="ghost" icon="back" href={`/foro/${cat}`}>
            {t("backToCat")}
          </Button>
        </ErrorState>
      </PageFrame>
    )
  }

  if (!thread) {
    return (
      <PageFrame>
        <Empty icon="alert" title={t("notFoundTitle")} lead={t("notFoundLead")}>
          <Button variant="pri" icon="back" href={`/foro/${cat}`}>
            {t("backToCat")}
          </Button>
        </Empty>
      </PageFrame>
    )
  }


  const displayVotes = voteState?.votes ?? thread.votes
  const hasVoted = voteState?.voted ?? false

  // author or admin gates the solve + per-post write controls; identity is the
  // session user id (string) matched against the numeric forum author id.
  const canSolve = loggedIn && (currentUserId === String(thread.author.id) || admin)
  const canModifyPost = (authorId: number) => loggedIn && (currentUserId === String(authorId) || admin)
  // Reporting is offered on everything a signed-in reader did not write. Not
  // gated on `!admin`: an admin browsing the forum is a reader like any other,
  // and a report from them still belongs in the queue with a reason attached
  // rather than as a silent takedown.
  const canReport = (authorId: number) => loggedIn && currentUserId !== String(authorId)

  const handleVote = () => {
    if (!loggedIn) {
      router.push("/entrar")
      return
    }
    const prev = { voted: hasVoted, votes: displayVotes }
    // Optimistic toggle, then reconcile to whatever the server reports.
    setVoteState({ voted: !prev.voted, votes: Math.max(0, prev.votes + (prev.voted ? -1 : 1)) })
    voteThread(thread.id).then((res) => setVoteState(res ?? prev))
  }

  const handleTogglePin = () => {
    setPinned(thread.id, !thread.pinned).then((t) => {
      if (t) refetchThread()
    })
  }

  const handleToggleLock = () => {
    setLocked(thread.id, !thread.locked).then((t) => {
      if (t) refetchThread()
    })
  }

  const handleSolve = (postId: number) => {
    solveThread(thread.id, { postId }).then((t) => {
      if (t) {
        refetchThread()
        refetchPosts()
      }
    })
  }

  const handleUnsolve = () => {
    solveThread(thread.id, {}).then((t) => {
      if (t) {
        refetchThread()
        refetchPosts()
      }
    })
  }

  const handleReply = (v: { body: string }) => {
    createPost(thread.id, { body: v.body }).then((created) => {
      if (created) {
        setReplyKey((k) => k + 1)
        refetchPosts()
        refetchThread()
      }
    })
  }

  const handleEdit = (postId: number, body: string) => {
    editPost(postId, { body }).then((updated) => {
      if (updated) {
        setEditingId(null)
        refetchPosts()
      }
    })
  }

  const handleDelete = (postId: number) => setPendingDelete(postId)
  const confirmDelete = () => {
    const postId = pendingDelete
    setPendingDelete(null)
    if (postId == null) return
    deletePost(postId).then((res) => {
      if (res) {
        refetchThread()
        refetchPosts()
      }
    })
  }

  return (
    <PageFrame className="pt-6">
      <nav className="mb-5 flex flex-wrap items-center gap-2 font-mono text-11/none font-semibold uppercase tracking-caps text-txt-dim">
        <Link href="/foro" className="no-underline transition-colors hover:text-txt">
          {t("breadcrumb")}
        </Link>
        <span className="text-line-2">›</span>
        <Link href={`/foro/${thread.catSlug}`} className="no-underline transition-colors hover:text-txt">
          {thread.catName}
        </Link>
        <span className="text-line-2">›</span>
        <span className="min-w-0 truncate text-txt-muted">{thread.title}</span>
      </nav>

      <header className="mb-6 border-b border-solid border-line pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          {thread.pinned && <Badge tone="new">{t("pinned")}</Badge>}
          {thread.locked && (
            <Badge>
              <span className="inline-flex items-center gap-1">
                <Icon name="lock" size={11} /> {t("locked")}
              </span>
            </Badge>
          )}
          {thread.solved && <Badge tone="ok">{t("solved")}</Badge>}
        </div>
        <h1 className="text-[clamp(1.75rem,4vw,2.625rem)]">{thread.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Byline author={toAuthor(thread.author)} when={thread.createdAt} now={now} link={Boolean(thread.author.handle)} />
          <span className="flex items-center gap-4 font-mono text-11/none font-medium uppercase tracking-caps text-txt-muted">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="list" size={13} className="text-accent" /> {t("repliesCount", { count: thread.replies })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="eye" size={13} className="text-accent" /> {t("viewsCount", { count: fmtNum(thread.views) })}
            </span>
          </span>

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={handleVote}
              disabled={voting}
              aria-pressed={hasVoted}
              className={cn(
                "inline-flex items-center gap-2 border border-solid py-[0.5625rem] px-3.5 cut-tag cut-tag-edge font-mono text-12 font-semibold uppercase tracking-caps focus-edge",
                "transition-[color,border-color,background] duration-[140ms]",
                hasVoted
                  ? "border-accent [--cut-line:var(--accent)] bg-accent-soft text-accent"
                  : "border-line-2 [--cut-line:var(--line-2)] text-txt-muted hover:border-accent-line hover:[--cut-line:var(--accent-line)] hover:text-accent-bright",
                voting && "opacity-60 pointer-events-none",
              )}
            >
              <Icon name="trending" size={14} />
              <span className="tabular-nums">{fmtNum(displayVotes)}</span>
              <span>{hasVoted ? t("voted") : t("vote")}</span>
            </button>

            {canReport(thread.author.id) && (
              <ReportButton contentType="forum_thread" contentId={thread.id} />
            )}

            {admin && (
              <>
                <Button size="sm" icon="bookmark" onClick={handleTogglePin} loading={pinning}>
                  {thread.pinned ? t("unpin") : t("pin")}
                </Button>
                <Button size="sm" icon="lock" onClick={handleToggleLock} loading={locking}>
                  {thread.locked ? t("reopen") : t("close")}
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {postsLoading && items.length === 0 ? (
        <div className="grid min-h-[30vh] place-items-center">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <Empty size="panel" icon="mail" title={t("emptyTitle")} lead={t("emptyLead")} />
      ) : (
        <>
          <div className="grid gap-4">
            {items.map((post) => {
              const isEditing = editingId === post.id
              const editable = canModifyPost(post.author.id)
              const showSolveMark = canSolve && !post.isOp && !post.isSolution
              const showUnsolve = canSolve && post.isSolution
              const reportable = canReport(post.author.id)
              const showFooter = !isEditing && (editable || showSolveMark || showUnsolve || reportable)

              return (
                <article
                  key={post.id}
                  className={cn(
                    "border border-solid border-line bg-panel p-5 cut-corner cut-corner-edge [--cut-line:var(--line)]",
                    post.isSolution && "border-accent-line border-l-4 border-l-accent",
                  )}
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-solid border-line pb-3">
                    <Byline author={toAuthor(post.author)} when={post.createdAt} now={now} link={Boolean(post.author.handle)} />
                    <span className="flex items-center gap-2">
                      {post.isOp && <Badge tone="new">{t("op")}</Badge>}
                      {post.isSolution && <Badge tone="ok">{t("solution")}</Badge>}
                    </span>
                  </div>

                  {isEditing ? (
                    <div>
                      {editError && <ErrorNote>{editError}</ErrorNote>}
                      <ForumComposer
                        initialBody={post.body}
                        submitLabel={t("save")}
                        busy={editing}
                        onSubmit={(v) => handleEdit(post.id, v.body)}
                        onCancel={() => {
                          setEditError(null)
                          setEditingId(null)
                        }}
                      />
                    </div>
                  ) : (
                    <ForumMarkdown>{post.body}</ForumMarkdown>
                  )}

                  {showFooter && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-solid border-line pt-3">
                      {showSolveMark && (
                        <Button size="sm" icon="check" onClick={() => handleSolve(post.id)} loading={solving}>
                          {t("markSolution")}
                        </Button>
                      )}
                      {showUnsolve && (
                        <Button size="sm" icon="x" onClick={handleUnsolve} loading={solving}>
                          {t("unmarkSolution")}
                        </Button>
                      )}
                      {reportable && (
                        <ReportButton contentType="forum_post" contentId={post.id} />
                      )}
                      {editable && (
                        <span className="ml-auto flex items-center gap-2">
                          <IconButton
                            name="edit"
                            label={t("edit")}
                            size="sm"
                            onClick={() => {
                              setEditError(null)
                              setEditingId(post.id)
                            }}
                          />
                          {!post.isOp && (
                            <IconButton
                              name="trash"
                              label={t("delete")}
                              size="sm"
                              className="hover:border-bad hover:text-bad"
                              onClick={() => handleDelete(post.id)}
                            />
                          )}
                        </span>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          {postsError && <ErrorNote>{postsError}</ErrorNote>}

          {hasMorePosts && (
            <div className="mt-5 flex justify-center">
              <Button icon="chevronDown" onClick={loadMorePosts} disabled={loadingMorePosts}>
                {loadingMorePosts ? t("loadingMore") : t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}

      {thread.locked ? (
        <div className="mt-8 flex items-center justify-center gap-2 border border-solid border-line bg-panel-2 py-4 px-5 cut-corner cut-corner-edge font-mono text-12 font-semibold uppercase tracking-caps text-txt-muted">
          <Icon name="lock" size={14} /> {t("closedNotice")}
        </div>
      ) : loggedIn ? (
        <div className="mt-8">
          <h2 className="mb-3 font-display text-18 font-bold uppercase not-italic tracking-text text-txt">{t("replyTitle")}</h2>
          {replyError && <ErrorNote>{replyError}</ErrorNote>}
          <ForumComposer key={replyKey} submitLabel={t("replySubmit")} busy={replying} onSubmit={handleReply} />
        </div>
      ) : (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 border border-solid border-line bg-panel py-5 px-5 cut-corner cut-corner-edge text-center">
          <span className="font-body text-14 text-txt-muted">{t("joinConversation")}</span>
          <Button variant="pri" size="sm" icon="user" href="/entrar">
            {t("loginToReply")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete != null}
        tone="error"
        title={t("confirmDeleteTitle")}
        body={t("confirmDelete")}
        confirmLabel={t("delete")}
        onConfirm={confirmDelete}
        onClose={() => setPendingDelete(null)}
      />
    </PageFrame>
  )
}
