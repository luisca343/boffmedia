"use client";

import Link from "next/link";
import { use, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { NotFoundPanel } from "../../_components/NotFoundPanel";
import { Button, HeroArt, Meta, Skeleton } from "../../_components/ui";
import { useArticle, useNewsroom } from "../../_hooks/queries";
import { folioOf } from "../../_utils/article";
import { articlesOfIssue, contentsOf, pickLead } from "../../_utils/issue";
import { ArticleExtras } from "./_components/ArticleExtras";
import { ArticleBody } from "./_components/ArticleBody";
import { ArticleFooter } from "./_components/ArticleFooter";
import { ArticleHeader } from "./_components/ArticleHeader";
import { ArticleSidebar } from "./_components/ArticleSidebar";
import { ShareModal } from "./_components/ShareModal";
import { UpNext } from "./_components/UpNext";

const BASE = "/smartrotom/furrettoday";

export default function ArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = useTranslations("furrettoday.article");
  const ts = useTranslations("furrettoday.sectionNames");
  const { id } = use(params);
  const numericId = Number(id);
  // «/leer/abc» is not an article: no request is made for it.
  const validId = Number.isInteger(numericId) && numericId > 0;

  const { data: article, isLoading, error } = useArticle(numericId);
  const { articles } = useNewsroom();
  const [shareOpen, setShareOpen] = useState(false);

  // Where this article sits in its issue's contents page, e.g. «Nº 5 · pág. 03».
  const folio = useMemo(() => {
    if (!article?.issue) return null;
    const pool = articlesOfIssue(articles, article.issue);
    const entry = contentsOf(pool, pickLead(pool)).find((e) => e.article.id === article.id);
    return entry
      ? folioOf(article.issue, entry.k, (parts) => t("folio", parts))
      : null;
  }, [article, articles, t]);

  // A removed, never-existing or unpublished article all read the same, so a
  // draft's content never reaches a reader even if the endpoint returned one.
  if (!validId || error || (!isLoading && (!article || !article.published))) {
    return <NotFoundPanel variant="article" />;
  }

  if (isLoading || !article) {
    return (
      <div className="ft-wrap max-w-[55rem] py-16">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-4 h-24 w-full" />
        <Skeleton className="mt-6 h-[26.25rem] w-full" />
        <div className="mt-8 grid gap-3">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-3/4" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="border-b-ft-hair border-dashed border-b-ft-ink bg-ft-paper-2">
        <div className="ft-wrap flex items-center gap-3 py-1">
          <Link
            href={BASE}
            className="font-ft-ui inline-flex min-h-11 items-center rounded-ft-pill px-3 text-sm font-bold uppercase tracking-[0.06em] hover:bg-ft-ink/5"
          >
            {t("backCover")}
          </Link>
          <Meta>/</Meta>
          <Meta>{ts(article.section)}</Meta>
          <div className="ml-auto">
            <Button variant="neutral" size="sm" onClick={() => setShareOpen(true)}>
              {t("share")}
            </Button>
          </div>
        </div>
      </div>

      <ArticleHeader article={article} folio={folio} />

      <div className="ft-wrap py-6">
        <div className="border-ft-thick overflow-hidden rounded-ft-lg border-ft-ink shadow-ft-pop-lg">
          <HeroArt
            accent={article.accent}
            src={article.imageUrl}
            alt={article.title}
            className="h-[26.25rem] w-full ftw-2300:h-[34rem] ftc-600:h-[14rem]"
          />
        </div>
        <div className="mt-2.5 flex justify-between">
          <Meta>{t("illustration")}</Meta>
          <Meta>{t("figure")}</Meta>
        </div>
      </div>

      <main className="ft-wrap pb-16 pt-6">
        <div className="grid grid-cols-[minmax(0,1fr)_20rem] gap-x-14 gap-y-10 ftw-1700:grid-cols-[minmax(0,46rem)_20rem] ftw-1700:justify-center ftw-1700:gap-x-20 ftw-2300:grid-cols-[minmax(0,52rem)_24rem] ftw-2300:gap-x-24 ftc-1000:grid-cols-1">
          <article className="col-start-1 min-w-0">
            <ArticleExtras article={article} />
            <ArticleBody content={article.content} />
          </article>

          <div className="col-start-2 row-span-2 row-start-1 ftc-1000:col-start-1 ftc-1000:row-span-1 ftc-1000:row-start-auto">
            <ArticleSidebar
              article={article}
              articles={articles}
              onShare={() => setShareOpen(true)}
            />
          </div>

          <div className="col-start-1 min-w-0">
            <ArticleFooter article={article} />
          </div>
        </div>
      </main>

      <UpNext article={article} articles={articles} />

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={article.title}
      />
    </div>
  );
}
