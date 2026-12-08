"use client";

import { useTranslations } from "next-intl";

import { ApiError } from "@/services/boffAPI";

import { Button, EmptyState, Skeleton } from "../../_components/ui";
import { useIssue } from "../../_hooks/queries";
import { NewsroomHeader } from "../_components/NewsroomHeader";
import { BriefCard } from "./_components/BriefCard";
import { PollCard } from "./_components/PollCard";
import { PosterCard } from "./_components/PosterCard";
import { TestCard } from "./_components/TestCard";

/**
 * Redacción › Este número: the weekly features of the issue on Portada. Today
 * that is the poll, the Breve, the Póster and the Test. The role gate is `../layout.tsx`.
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

      <div className="ft-desk pb-12 pt-4">
        <div>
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
              {/* Full width, like the rest of the app: the small cards side by side, the Test below. */}
              <div className="grid grid-cols-2 items-start gap-5 ftc-1000:grid-cols-1">
                <div className="flex min-w-0 flex-col gap-5">
                  <PollCard state={data} />
                  <BriefCard state={data} />
                </div>
                <div className="min-w-0">
                  <PosterCard state={data} />
                </div>
              </div>
              <TestCard state={data} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
