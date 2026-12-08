"use client";

import { useTranslations } from "next-intl";

import { ApiError } from "@/services/boffAPI";

import { Button, EmptyState, Skeleton } from "../../_components/ui";
import { useIssue } from "../../_hooks/queries";
import { NewsroomHeader } from "../_components/NewsroomHeader";
import { BriefCard } from "./_components/BriefCard";
import { PollCard } from "./_components/PollCard";

/**
 * Redacción › Este número: the weekly features of the issue on Portada. Today
 * that is the poll and the Breve. The role gate is `../layout.tsx`.
 */
export default function EditarNumeroPage() {
  const t = useTranslations("furrettoday.numero");
  const th = useTranslations("furrettoday.newsroomHeader");
  const { data, error, isPending, refetch, isFetching } = useIssue("latest");

  const noIssue = error instanceof ApiError && error.statusCode === 404;

  return (
    <div>
      <NewsroomHeader
        zone="issue"
        trailing={data ? th("issueCounts", { issue: data.issue }) : ""}
      />

      <main className="ft-wrap pb-12 pt-4">
        <div className="mx-auto max-w-3xl ftw-2300:max-w-5xl ftw-3200:max-w-6xl">
          {isPending && !error ? (
            <div aria-busy="true">
              <Skeleton className="h-[26rem] w-full" />
            </div>
          ) : noIssue ? (
            <EmptyState title={t("noIssueTitle")} message={t("noIssueMessage")} />
          ) : error || !data ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 rounded-ft-md border-2 border-ft-bad bg-ft-pink-soft px-3.5 py-2.5"
            >
              <p className="min-w-0 flex-1 text-sm font-bold leading-snug text-ft-bad">
                {t("loadError")}
              </p>
              <Button variant="bad" size="sm" onClick={() => void refetch()} disabled={isFetching}>
                {t("loadRetry")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <PollCard state={data} />
              <BriefCard state={data} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
