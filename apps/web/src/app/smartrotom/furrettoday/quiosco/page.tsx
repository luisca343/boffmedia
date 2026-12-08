"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { ArticleCard } from "../_components/ArticleCard";
import { Cover } from "../_components/cover/Cover";
import { CollectorStrip } from "../_components/home/CollectorStrip";
import { NotFoundPanel } from "../_components/NotFoundPanel";
import { Skeleton } from "../_components/ui";
import { useNewsroom } from "../_hooks/queries";
import { articlesOfIssue, currentIssueOf, pickLead, sideLines } from "../_utils/issue";
import { EditorialBoard } from "./_components/EditorialBoard";

/**
 * Quiosco: one back issue, `?n=<issue>` (the current one without it). The cover
 * is derived with the same rules as Portada, so the two can never disagree.
 */
function KioskScreen() {
  const t = useTranslations("furrettoday.quiosco");
  const params = useSearchParams();
  const { articles, isLoading, error } = useNewsroom();

  const raw = params.get("n");
  const requested = raw === null ? null : /^\d+$/.test(raw) ? Number(raw) : Number.NaN;

  const issue = useMemo(() => {
    const published = articles.filter((a) => a.published);
    const n = requested ?? currentIssueOf(published);
    if (n === null || Number.isNaN(n)) return null;
    const list = articlesOfIssue(published, n);
    if (list.length === 0) return null;
    const lead = pickLead(list);
    return lead ? { n, list, lead, sides: sideLines(list, lead) } : null;
  }, [articles, requested]);

  if (error) throw error;

  if (isLoading) {
    return (
      <div aria-busy="true" className="ft-wrap py-10">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="mt-6 h-72 w-full" />
      </div>
    );
  }

  if (!issue) return <NotFoundPanel variant="issue" />;

  const rest = issue.list.filter((a) => a.id !== issue.lead.id);

  return (
    <div>
      <Cover
        issue={issue.n}
        dateline={issue.lead.dateline}
        lead={issue.lead}
        sides={issue.sides}
      />

      {rest.length > 0 ? (
        <section aria-labelledby="ft-kiosk-articles" className="ft-wrap py-8">
          <h2 id="ft-kiosk-articles" className="font-ft-display text-[2.5rem] leading-none ftc-1000:text-3xl">
            {t("articlesTitle", { issue: issue.n })}
          </h2>
          <div className="mt-5 grid grid-cols-3 gap-5 ftw-1700:grid-cols-4 ftw-2300:grid-cols-5 ftw-3200:grid-cols-6 ftc-1000:grid-cols-2 ftc-600:grid-cols-1">
            {rest.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      ) : null}

      <CollectorStrip exclude={issue.n} />
      <EditorialBoard />
    </div>
  );
}

/** `useSearchParams` needs a Suspense boundary or `next build` fails. */
export default function QuioscoPage() {
  return (
    <Suspense
      fallback={
        <div className="ft-wrap py-10">
          <Skeleton className="h-10 w-1/2" />
        </div>
      }
    >
      <KioskScreen />
    </Suspense>
  );
}
