"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { USER_ROLES } from "@boffmedia/shared/roles";
import { useBoffSession } from "@/services/useBoffSession";
import { useFormat } from "@boffmedia/ui/useFormat";

import { articleHref } from "../../../_components/ArticleCard";
import {
  Avatar,
  Button,
  CardFlat,
  Eyebrow,
  Field,
  Meta,
  Textarea,
} from "../../../_components/ui";
import {
  useComments,
  useHideComment,
  usePostComment,
  useStaffComments,
} from "../../../_hooks/queries";
import { ftToast } from "../../../_utils/toast";
import { relatedTo, type FtArticle } from "../../../_utils/article";

function ReadingProgress() {
  const t = useTranslations("furrettoday");
  const [pct, setPct] = useState(0);

  useEffect(() => {
    function onScroll() {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setPct(
        Math.min(100, Math.max(0, (doc.scrollTop / Math.max(1, total)) * 100)),
      );
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <CardFlat className="p-4">
      <div className="flex justify-between">
        <Eyebrow className="text-ft-pink-ink">{t("sidebar.progress")}</Eyebrow>
        <Meta>{Math.round(pct)}%</Meta>
      </div>
      <div className="border-ft mt-2 h-3 overflow-hidden rounded-ft-pill border-ft-ink bg-ft-paper-2">
        <div
          className="h-full bg-ft-pink transition-[width] duration-75 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>
    </CardFlat>
  );
}

const COMMENT_MAX = 500;

function SidebarShare({ onShare }: { onShare: () => void }) {
  const t = useTranslations("furrettoday");
  return (
    <CardFlat className="p-4">
      <Eyebrow className="mb-2 text-ft-pink-ink">{t("sidebar.share")}</Eyebrow>
      <Button variant="accent" size="sm" onClick={onShare} className="w-full">
        {t("sidebar.shareArticle")}
      </Button>
    </CardFlat>
  );
}

function SidebarRelated({
  article,
  articles,
}: {
  article: FtArticle;
  articles: FtArticle[];
}) {
  const t = useTranslations("furrettoday");
  const ts = useTranslations("furrettoday.sectionNames");
  const items = relatedTo(article, articles, 3);
  if (items.length === 0) return null;

  return (
    <CardFlat className="p-4">
      <Eyebrow className="mb-3 text-ft-pink-ink">{t("sidebar.related")}</Eyebrow>
      <div className="grid gap-3">
        {items.map((a, i) => (
          <Link
            key={a.id}
            href={articleHref(a.id)}
            className="grid min-h-11 grid-cols-[2.5rem_1fr] items-center gap-2.5 rounded-ft-md p-1.5 hover:bg-ft-ink/5"
          >
            <span
              className="ft-stamp shrink-0"
              style={{ fontSize: 34 }}
              aria-hidden="true"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0">
              <div className="font-ft-display text-base leading-tight">
                {a.title}
              </div>
              <Meta className="mt-0.5 block">{ts(a.section)}</Meta>
            </div>
          </Link>
        ))}
      </div>
    </CardFlat>
  );
}

function SidebarComments({ newsId }: { newsId: number }) {
  const t = useTranslations("furrettoday");
  const { date } = useFormat();
  const formatCommentDate = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return date(d, { day: "numeric", month: "short" });
  };
  const { hasRole } = useBoffSession();
  // Staff read the full list (hidden ones included); readers the public one.
  const isStaff = hasRole([USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET]);
  const { data: publicComments } = useComments(newsId, !isStaff);
  const { data: staffComments } = useStaffComments(newsId, isStaff);
  const comments = isStaff ? staffComments : publicComments;
  const post = usePostComment(newsId);
  const hide = useHideComment(newsId);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const list = comments ?? [];
  const visibleCount = list.filter((c) => !("hidden" in c && c.hidden)).length;

  function toggleHidden(id: number, hidden: boolean) {
    hide.mutate(
      { id, hidden },
      { onError: () => ftToast(t("sidebar.hideFailed"), { kind: "error" }) },
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = body.trim();
    if (!value) {
      // Nothing is sent: say why under the field and put the cursor back in it.
      setError(t("sidebar.commentEmpty"));
      areaRef.current?.focus();
      return;
    }
    setError(null);
    post.mutate(value, {
      onSuccess: () => setBody(""),
      onError: () => {
        setError(t("sidebar.commentFailed"));
        areaRef.current?.focus();
      },
    });
  }

  return (
    <CardFlat className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <Eyebrow className="text-ft-pink-ink">{t("sidebar.comments")}</Eyebrow>
        <Meta>{visibleCount}</Meta>
      </div>

      {list.length > 0 ? (
        <div className="grid gap-3">
          {list.map((c) => {
            const hidden = "hidden" in c && c.hidden === true;
            return (
              <div key={c.id} className="flex gap-2.5">
                <Avatar name={c.username} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-ft-ui truncate text-[0.8125rem] font-bold ${hidden ? "opacity-60" : ""}`}
                    >
                      @{c.username}
                    </span>
                    <Meta className="shrink-0 text-xs">
                      {formatCommentDate(c.createdAt)}
                    </Meta>
                  </div>
                  <p
                    className={`text-sm leading-snug text-ft-body ${hidden ? "opacity-60" : ""}`}
                  >
                    {c.body}
                  </p>
                  {isStaff ? (
                    <div className="mt-1 flex items-center gap-2">
                      {hidden ? (
                        <span className="rounded-ft-pill border-ft border-dashed border-ft-ink px-2 py-0.5 text-xs font-bold">
                          {t("sidebar.hiddenBadge")}
                        </span>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleHidden(c.id, !hidden)}
                        disabled={hide.isPending}
                        aria-label={t(
                          hidden ? "sidebar.showAria" : "sidebar.hideAria",
                          { name: c.username },
                        )}
                      >
                        {hidden ? t("sidebar.show") : t("sidebar.hide")}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Meta className="block">{t("sidebar.commentsEmpty")}</Meta>
      )}

      <form onSubmit={submit} noValidate className="mt-3.5 grid gap-2">
        <Field
          label={t("sidebar.commentLabel")}
          error={error}
          counter={{ n: body.length, max: COMMENT_MAX }}
        >
          <Textarea
            ref={areaRef}
            value={body}
            maxLength={COMMENT_MAX}
            onChange={(e) => {
              setBody(e.target.value);
              if (error) setError(null);
            }}
            placeholder={t("article.commentPlaceholder")}
            rows={3}
            disabled={!post.canComment}
          />
        </Field>
        {post.canComment ? null : (
          <p className="text-sm font-semibold leading-snug text-ft-deck">
            {t("sidebar.signInToComment")}
          </p>
        )}
        <Button
          type="submit"
          variant="accent"
          size="sm"
          disabled={!post.canComment || post.isPending}
        >
          {post.isPending ? t("sidebar.posting") : t("sidebar.post")}
        </Button>
      </form>
    </CardFlat>
  );
}

/** The whole right rail: reading progress, share, related reads, comments. */
export function ArticleSidebar({
  article,
  articles,
  onShare,
}: {
  article: FtArticle;
  articles: FtArticle[];
  onShare: () => void;
}) {
  return (
    <aside className="sticky top-16 grid gap-5 ftc-1000:static">
      <ReadingProgress />
      <SidebarShare onShare={onShare} />
      <SidebarRelated article={article} articles={articles} />
      <SidebarComments newsId={article.id} />
    </aside>
  );
}
