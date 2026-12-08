"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import type { FtTopEntry } from "../../_utils/issue";
import { articleHref } from "../ArticleCard";

/**
 * Top 5: the most-clapped articles, each bar relative to the first row. A row
 * with no claps has an empty bar. Renders nothing when there is nothing to rank.
 */
export function Top5({ entries }: { entries: FtTopEntry[] }) {
  const t = useTranslations("furrettoday.top5");
  if (entries.length === 0) return null;

  return (
    <section id="top5" aria-labelledby="ft-top5" className="ft-wrap py-8">
      <h2 id="ft-top5" className="font-ft-display text-[2.5rem] leading-none ftc-1000:text-3xl">
        {t("title")}
      </h2>
      <p className="font-ft-deck mt-1 text-base font-semibold italic text-ft-deck">
        {t("subtitle")}
      </p>
      <ol className="mt-5 grid gap-3 ftw-1700:grid-cols-2 ftw-2300:grid-cols-3">
        {entries.map(({ article, claps, ratio }, i) => (
          <li key={article.id}>
            <Link
              href={articleHref(article.id)}
              className="ft-lift border-ft rounded-ft-md grid min-h-11 grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3 border-ft-ink bg-white px-3 py-2.5 shadow-ft-pop-sm"
            >
              <span className="font-ft-display text-3xl leading-none text-ft-pink-ink">{i + 1}</span>
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className="text-sm font-bold leading-snug">{article.title}</span>
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 flex-1 overflow-hidden rounded-full border-2 border-ft-ink bg-ft-paper-2"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full bg-ft-pink"
                      style={{ width: `${Math.round(ratio * 100)}%` }}
                    />
                  </span>
                  <span className="font-ft-ui shrink-0 text-sm font-bold tabular-nums">
                    {t("claps", { count: claps })}
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
