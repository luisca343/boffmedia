"use client";

import { useEffect, useRef, useState } from "react";
import { useFormat } from "@boffmedia/ui/useFormat";
import { useTranslations } from "next-intl";
import type { FurretIssue } from "@boffmedia/shared";

import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";

import { SaveFailureRow } from "../../editar/_components/SaveFailureRow";
import { POLL_CLOSED, useVote } from "../../_hooks/queries";
import { pollPercents } from "../../_utils/issue";
import { ftToast } from "../../_utils/toast";
import { Button } from "../ui";

// One tone per option, in vote-index order (the canvas' four).
const TONES = ["bg-ft-yellow", "bg-ft-cyan", "bg-ft-pink-soft", "bg-ft-yellow-soft"] as const;

/**
 * The weekly poll (`#encuesta`). One block, four honest states:
 *  - open + signed in: the options are buttons; after voting, the results with
 *    the reader's choice marked and «Cambiar mi voto» (a vote is replaceable
 *    until the poll closes);
 *  - open + signed out: the same options, and pressing one explains that a
 *    Minecraft-linked session is needed (never a silent failure);
 *  - closed: read-only results with a closed note.
 * Renders nothing while loading or when the issue has no poll.
 */
export function Encuesta({ poll }: { poll: FurretIssue | undefined }) {
  const t = useTranslations("furrettoday.poll");
  const { date } = useFormat();
  const uuid = useRotomUuid();
  const vote = useVote(poll?.issue ?? 0);

  // «Cambiar mi voto» puts the options back so another can be picked.
  const [changing, setChanging] = useState(false);
  const [askedToSignIn, setAskedToSignIn] = useState(false);
  const [lastOption, setLastOption] = useState<number | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  // The poll closing under the reader (staff toggle, close time) is announced once.
  const wasClosed = useRef(poll?.closed ?? false);
  useEffect(() => {
    if (poll?.closed && !wasClosed.current) ftToast(t("closedNow"), { kind: "info" });
    wasClosed.current = poll?.closed ?? false;
  }, [poll?.closed, t]);

  if (!poll || !poll.hasPoll) return null;

  const signedIn = Boolean(uuid);
  const mine = poll.myVote;
  const showResults = poll.closed || (mine !== null && !changing);
  const percents = pollPercents(poll.counts);
  const closesWhen = poll.closesAt
    ? date(new Date(poll.closesAt), {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "Europe/Madrid",
      })
    : null;

  const note = poll.closed
    ? t("noteClosed", { count: poll.total })
    : mine !== null
      ? closesWhen
        ? t("noteVoted", { count: poll.total, when: closesWhen })
        : t("noteVotedNoEnd", { count: poll.total })
      : signedIn
        ? t("noteOpen")
        : t("noteSignedOut");

  function pick(option: number) {
    if (!signedIn) {
      setAskedToSignIn(true);
      return;
    }
    setLastOption(option);
    setFailure(null);
    vote.mutate(option, {
      onSuccess: () => {
        setChanging(false);
        ftToast(t("voted"));
      },
      onError: (error) => {
        // Closed under them: the hook re-reads the poll and the results view takes over.
        if (apiErrorCodeFrom(error) === POLL_CLOSED) return;
        setFailure(userMessageFrom(error, t("voteError")));
      },
    });
  }

  const busy = vote.isPending;

  return (
    <section
      id="encuesta"
      aria-labelledby="ft-poll"
      className="border-ft border-x-0 border-ft-ink bg-ft-pink"
    >
      <div className="ft-wrap grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start gap-8 py-7 ftc-1000:grid-cols-1 ftc-1000:gap-5 ftw-2300:gap-14 ftw-2300:py-10">
        <div className="flex flex-col items-start gap-2.5">
          <span className="font-ft-display -rotate-2 bg-ft-ink px-3 py-0.5 text-xl text-ft-yellow ftw-2300:text-3xl">
            {t("eyebrow")}
          </span>
          <h2
            id="ft-poll"
            className="font-ft-display text-[2.5rem] leading-[0.95] text-white [text-shadow:4px_4px_0_rgb(var(--ft-ink))] ftc-1000:text-3xl ftw-2300:text-6xl ftw-3200:text-7xl"
          >
            {poll.question}
          </h2>
          <p role="status" className="font-ft-ui text-base font-bold text-ft-ink ftw-2300:text-xl">
            {note}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 ftw-2300:gap-4">
          {showResults ? (
            <ul aria-label={t("optionsLabel")} className="flex flex-col gap-2.5 ftw-2300:gap-4">
              {poll.options.map((label, i) => (
                <li key={`${i}-${label}`}>
                  <OptionFace
                    label={label}
                    tone={TONES[i % TONES.length]}
                    percent={percents[i]}
                    votes={t("voteCount", { count: poll.counts[i] ?? 0 })}
                    chosen={mine === i}
                    chosenLabel={t("yourVote")}
                    results
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div role="group" aria-label={t("optionsLabel")} className="flex flex-col gap-2.5 ftw-2300:gap-4">
              {poll.options.map((label, i) => (
                <button
                  key={`${i}-${label}`}
                  type="button"
                  aria-pressed={mine === i}
                  disabled={busy}
                  onClick={() => pick(i)}
                  className="ft-lift block w-full text-left disabled:cursor-wait disabled:opacity-60"
                >
                  <OptionFace
                    label={label}
                    tone={TONES[i % TONES.length]}
                    percent={0}
                    chosen={mine === i}
                    chosenLabel={t("yourVote")}
                    pending={busy && lastOption === i}
                  />
                </button>
              ))}
            </div>
          )}

          {askedToSignIn && !signedIn && !poll.closed ? (
            <p
              role="alert"
              className="rounded-ft-md border-2 border-ft-ink bg-white px-3.5 py-2.5 text-sm font-bold leading-snug"
            >
              {t("signedOutAlert")}
            </p>
          ) : null}

          {failure ? (
            <SaveFailureRow
              reason={failure}
              busy={busy}
              onRetry={() => lastOption !== null && pick(lastOption)}
            />
          ) : null}

          {!poll.closed && signedIn && mine !== null ? (
            <div className="flex">
              <Button
                variant="neutral"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setFailure(null);
                  setChanging((c) => !c);
                }}
              >
                {changing ? t("keep") : t("change")}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/**
 * One option, as a printed bar. In results mode the fill is the share of votes
 * and the percentage is shown; in pick mode it is a plain label. Purely visual:
 * the element around it (button or list item) carries the semantics.
 */
function OptionFace({
  label,
  tone,
  percent,
  votes,
  chosen,
  chosenLabel,
  results = false,
  pending = false,
}: {
  label: string;
  tone: string;
  percent: number;
  votes?: string;
  chosen: boolean;
  chosenLabel: string;
  results?: boolean;
  pending?: boolean;
}) {
  return (
    <span
      className={[
        "border-ft relative flex min-h-[3.25rem] items-center gap-3 overflow-hidden rounded-ft-md border-ft-ink bg-white px-4 text-ft-ink ftw-2300:min-h-[4.5rem] ftw-2300:px-6",
        chosen ? "shadow-[0_0_0_4px_rgb(var(--ft-ink)),5px_7px_0_4px_rgb(var(--ft-yellow))]" : "shadow-ft-pop-sm",
        pending ? "animate-pulse motion-reduce:animate-none" : "",
      ].join(" ")}
    >
      {results ? (
        <>
          <span aria-hidden="true" className={`absolute inset-y-0 left-0 ${tone}`} style={{ width: `${percent}%` }} />
          {/* The fill's edge as two ticks at top and bottom, so it never cuts through the option text. */}
          {percent > 0 && percent < 100 ? (
            <>
              <span
                aria-hidden="true"
                className="absolute top-0 h-2.5 w-[3px] -translate-x-1/2 bg-ft-ink"
                style={{ left: `${percent}%` }}
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0 h-2.5 w-[3px] -translate-x-1/2 bg-ft-ink"
                style={{ left: `${percent}%` }}
              />
            </>
          ) : null}
        </>
      ) : null}
      <span className="font-ft-ui relative text-base font-bold leading-tight ftw-2300:text-2xl">
        {chosen ? (
          <>
            <span aria-hidden="true">✓ </span>
            <span className="sr-only">{chosenLabel}: </span>
          </>
        ) : null}
        {label}
      </span>
      {results ? (
        <span className="relative ml-auto flex shrink-0 items-baseline gap-2">
          {votes ? (
            <span className="font-ft-ui text-sm font-semibold text-ft-ink/75 ftc-600:hidden ftw-2300:text-lg">
              {votes}
            </span>
          ) : null}
          <span className="font-ft-display text-[1.375rem] leading-none ftw-2300:text-4xl">{percent} %</span>
        </span>
      ) : null}
    </span>
  );
}
