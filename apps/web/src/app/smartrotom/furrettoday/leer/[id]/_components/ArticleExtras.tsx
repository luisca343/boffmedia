"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@boffmedia/ui/locale";

import { Eyebrow } from "../../../_components/ui";
import { countdownTo, type FtArticle } from "../../../_utils/article";

const MINUTE = 60_000;

/**
 * The current time, refreshed once a minute (never per second: MCEF pays for
 * every repaint). Under prefers-reduced-motion it is read once and never ticks.
 */
function useMinuteNow(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const id = window.setInterval(() => setNow(Date.now()), MINUTE);
    return () => window.clearInterval(id);
  }, [enabled]);
  return now;
}

/**
 * «Furret apunta» and the event box. Each shows only when its data exists; with
 * neither the component renders nothing. A past event keeps its date but drops
 * the running countdown (SC-94). The live region only speaks when the state
 * flips to past, never on a tick.
 */
export function ArticleExtras({ article }: { article: FtArticle }) {
  const t = useTranslations("furrettoday.article");
  const locale = useLocale();
  const { aside, eventAt, eventFacts } = article;
  const now = useMinuteNow(eventAt != null);

  if (!aside && !eventAt) return null;

  const tag = intlLocale(locale);
  const countdown = eventAt ? countdownTo(eventAt, now) : null;
  const past = countdown?.state === "past";

  return (
    <div className="mb-8 grid grid-cols-2 gap-5 ftc-600:grid-cols-1">
      {eventAt ? (
        <section
          aria-label={t("eventLabel")}
          className={`border-ft rounded-ft-lg border-ft-ink bg-ft-yellow p-5 shadow-ft-pop ${aside ? "" : "col-span-full"}`}
        >
          <Eyebrow className="text-ft-ink">{t("eventLabel")}</Eyebrow>
          <p className="font-ft-display mt-1 text-[1.75rem] leading-[1.05] tracking-[0.02em]">
            {eventAt.toLocaleDateString(tag, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <p className="font-ft-ui mt-1 text-lg font-bold tabular-nums">
            {eventAt.toLocaleTimeString(tag, {
              hour: "2-digit",
              minute: "2-digit",
              timeZoneName: "short",
            })}
          </p>
          <p className="font-ft-ui mt-3 text-base font-bold">
            {countdown && countdown.state === "future" ? (
              <>
                <span className="mi mr-2 text-ft-deck">{t("eventCountdownLabel")}</span>
                <span className="tabular-nums">
                  {countdown.days === 0 && countdown.hours === 0 && countdown.minutes === 0
                    ? t("eventSoon")
                    : t("eventCountdown", {
                        days: countdown.days,
                        hours: countdown.hours,
                        minutes: countdown.minutes,
                      })}
                </span>
              </>
            ) : (
              <span className="mi text-ft-deck">{t("eventPast")}</span>
            )}
          </p>
          {eventFacts ? (
            <p className="font-ft-ui mt-2 text-base font-semibold">{eventFacts}</p>
          ) : null}
          <span className="sr-only" aria-live="polite">
            {past ? t("eventPast") : ""}
          </span>
        </section>
      ) : null}

      {aside ? (
        <aside
          aria-label={t("asideLabel")}
          className={`border-ft rounded-ft-lg border-ft-ink border-l-[6px] border-l-ft-pink bg-ft-paper-2 p-5 ${eventAt ? "" : "col-span-full"}`}
        >
          <Eyebrow>{t("asideLabel")}</Eyebrow>
          <p className="font-ft-deck mt-2 text-[1.375rem] font-semibold italic leading-snug text-ft-ink">
            {aside}
          </p>
        </aside>
      ) : null}
    </div>
  );
}
