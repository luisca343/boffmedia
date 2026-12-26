"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { USER_ROLES } from "@boffmedia/shared/roles";
import { useBoffSession } from "@/services/useBoffSession";

import { Cover } from "./_components/cover/Cover";
import { CollectorStrip } from "./_components/home/CollectorStrip";
import { CartasAFurret } from "./_components/home/CartasAFurret";
import { Encuesta } from "./_components/home/Encuesta";
import { EnElServidor } from "./_components/home/EnElServidor";
import { EnEsteNumero } from "./_components/home/EnEsteNumero";
import { FotoSemana } from "./_components/home/FotoSemana";
import { NewsletterModal } from "./_components/home/NewsletterModal";
import { Poster } from "./_components/home/Poster";
import { SubscribeStrip } from "./_components/home/SubscribeStrip";
import { Test } from "./_components/home/Test";
import { Top5 } from "./_components/home/Top5";
import { YAdemas } from "./_components/home/YAdemas";
import { EmptyState, Marquee, Skeleton } from "./_components/ui";
import { useIssue, useNewsroom, useServerFeed } from "./_hooks/queries";
import {
  articlesOfIssue,
  contentsOf,
  currentIssueOf,
  MAX_TICKER_NOTICES,
  pickLead,
  sideLines,
  tickerItems,
  top5,
  yAdemas,
} from "./_utils/issue";

/** Masthead plus dashed shapes laid out like the cover: nothing spins or pulses. */
function PortadaSkeleton() {
  return (
    <div aria-busy="true" className="bg-ft-pink pb-8">
      <div className="mx-auto w-full max-w-[1180px] px-6 pt-6 ftw-1700:[zoom:1.2] ftw-2300:[zoom:1.55] ftw-3200:[zoom:2]">
        <p
          aria-hidden="true"
          className="font-ft-display ft-ink-stroke text-center text-[min(176px,14.5cqi)] leading-[0.84] text-white [text-shadow:8px_8px_0_rgb(var(--ft-ink))] ftc-1000:text-[min(112px,14.5cqi)]"
        >
          FURRET <span className="text-ft-yellow">TODAY</span>
        </p>
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)_400px_minmax(0,1fr)] items-start gap-8 ftc-1000:grid-cols-[minmax(0,1fr)_220px_minmax(0,1fr)] ftc-1000:gap-4 ftc-600:grid-cols-2">
          <div className="grid gap-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
          <Skeleton className="aspect-[1/1.08] w-full ftc-600:order-first ftc-600:col-span-2 ftc-600:mx-auto ftc-600:w-[min(300px,74cqi)]" />
          <div className="grid gap-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FurretTodayHome() {
  const t = useTranslations("furrettoday.home");
  const tp = useTranslations("furrettoday.poll");
  const ts = useTranslations("furrettoday.sectionNames");
  const tv = useTranslations("furrettoday.server");
  const { articles, isLoading, error } = useNewsroom();
  // The poll is a bonus on the cover: while it loads, fails or does not exist
  // the page simply has no Encuesta block and no «¡Vota dentro!» ticker item.
  const { data: poll } = useIssue("latest");
  // Same idea for «En el servidor»: no feed, no block and no notices.
  const { data: serverFeed } = useServerFeed();
  const { hasRole } = useBoffSession();
  const [newsletterOpen, setNewsletterOpen] = useState(false);

  const isStaff = hasRole([USER_ROLES.WINGULL2_ADMIN, USER_ROLES.WINGULL2_FURRET]);

  const voteItem = poll?.hasPoll && !poll.closed && poll.question
    ? tp("tickerVote", { question: poll.question })
    : null;

  const notices = useMemo(
    () =>
      (serverFeed ?? [])
        .filter((item) => item.ticker)
        .slice(0, MAX_TICKER_NOTICES)
        .map((item) => `${tv(`source.${item.source}`)} · ${item.title}`),
    [serverFeed, tv],
  );

  const cover = useMemo(() => {
    const published = articles.filter((a) => a.published);
    const issue = currentIssueOf(published);
    // Until anything is numbered, every published article stands in for the issue.
    const pool = issue === null ? published : articlesOfIssue(published, issue);
    const lead = pickLead(pool);
    const sides = sideLines(pool, lead);
    return {
      published,
      issue,
      lead,
      sides,
      rest: yAdemas(pool, lead, sides),
      contents: contentsOf(pool, lead),
      ticker: tickerItems(published, (a) => ts(a.section), voteItem, 8, notices),
    };
  }, [articles, ts, voteItem, notices]);

  // A failed query is not an empty issue: let the route's error boundary offer a retry.
  if (error) throw error;

  if (isLoading) return <PortadaSkeleton />;

  if (!cover.lead) {
    return (
      <div className="ft-wrap py-16">
        <EmptyState title={t("emptyTitle")} message={t("emptyMessage")} />
        {isStaff ? (
          <p className="mt-4 text-center">
            <Link
              href="/smartrotom/furrettoday/editar"
              className="font-ft-ui border-ft inline-flex min-h-11 items-center rounded-ft-pill border-ft-ink bg-white px-5 text-sm font-extrabold uppercase tracking-[0.06em] shadow-ft-pop-sm"
            >
              {t("emptyStaffLink")}
            </Link>
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <Marquee
        items={cover.ticker}
        variant="yellow"
        label={t("tickerLabel")}
        pauseLabel={t("tickerPause")}
        resumeLabel={t("tickerResume")}
        durationSeconds={40}
      />

      <Cover
        issue={cover.issue}
        dateline={cover.lead.dateline}
        lead={cover.lead}
        sides={cover.sides}
      />

      <YAdemas articles={cover.rest} />
      <EnEsteNumero entries={cover.contents} issue={cover.issue} />
      <EnElServidor items={serverFeed} />
      <Poster poster={poll?.poster} />
      <Top5 entries={top5(cover.published)} />
      <Encuesta poll={poll} />
      <Test quiz={poll?.quiz} />
      {poll ? <FotoSemana issue={poll} /> : null}
      {poll ? <CartasAFurret issue={poll} /> : null}
      <CollectorStrip />
      <SubscribeStrip onOpen={() => setNewsletterOpen(true)} />

      <NewsletterModal
        open={newsletterOpen}
        onClose={() => setNewsletterOpen(false)}
      />
    </div>
  );
}
