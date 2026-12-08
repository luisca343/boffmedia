"use client";

import { useTranslations } from "next-intl";

import type { FtArticle } from "../../_utils/article";
import { ArticleCard } from "../ArticleCard";

/** «Y además»: what did not fit on the cover. Renders nothing when empty. */
export function YAdemas({ articles }: { articles: FtArticle[] }) {
  const t = useTranslations("furrettoday.yAdemas");
  if (articles.length === 0) return null;

  return (
    <section aria-labelledby="ft-y-ademas" className="ft-wrap py-8">
      <h2 id="ft-y-ademas" className="font-ft-display text-[2.5rem] leading-none ftc-1000:text-3xl">
        {t("title")}
      </h2>
      <div className="mt-5 grid grid-cols-3 gap-4 ftw-1700:grid-cols-4 ftw-2300:grid-cols-5 ftw-3200:grid-cols-6 ftc-1000:grid-cols-2 ftc-600:grid-cols-1">
        {articles.map((a) => (
          <ArticleCard key={a.id} article={a} variant="compact" />
        ))}
      </div>
    </section>
  );
}
