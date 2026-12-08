"use client";

import Link from "next/link";
import { useFormat } from "@boffmedia/ui/useFormat";
import { useTranslations } from "next-intl";
import type { FurretServerFeedItem } from "@boffmedia/shared";

type Source = FurretServerFeedItem["source"];

// One tone per source, so a reader tells them apart before reading the chip.
const TONE: Record<Source, string> = {
  redaccion: "bg-white",
  torneos: "bg-ft-cyan",
  gobierno: "bg-ft-yellow",
};

const CARD =
  "flex min-h-11 flex-col gap-1 rounded-[14px] border-[3px] border-white px-3 py-2.5 text-left text-ft-ink";

/**
 * «En el servidor»: what is happening on the server right now, as a dark band
 * of cards (one per feed item): three to a row, and a sideways row on narrow screens. Torneos and Gobierno cards open their page; the
 * Redacción breve has no page, so it is a plain card. The API sends data, not
 * words: «En directo» and the date are formatted here for the reader's locale.
 * Renders nothing when the feed is empty or has not loaded.
 */
export function EnElServidor({ items }: { items: FurretServerFeedItem[] | undefined }) {
  const t = useTranslations("furrettoday.server");
  const { date } = useFormat();
  if (!items || items.length === 0) return null;

  const whenOf = (item: FurretServerFeedItem): string => {
    if (item.note) return item.note;
    if (item.live) return t("live");
    if (!item.at) return "";
    return date(new Date(item.at), { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
  };

  return (
    <section
      id="en-el-servidor"
      aria-labelledby="ft-server"
      className="border-x-0 border-t-0 border-b-[6px] border-ft-ink bg-ft-ink py-4 text-white"
    >
      <div className="ft-wrap grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-3 ftc-600:grid-cols-1">
        <h2
          id="ft-server"
          className="font-ft-display -rotate-3 text-[1.625rem] leading-[0.92] text-ft-yellow ftc-600:rotate-0"
        >
          {t("title")}
        </h2>
        <ul className="grid grid-cols-3 gap-3.5 px-1 pb-2 pt-1 ftw-1700:grid-cols-6 ftc-1000:auto-cols-[minmax(13.5rem,1fr)] ftc-1000:grid-flow-col ftc-1000:grid-cols-none ftc-1000:overflow-x-auto">
          {items.map((item) => {
            const when = whenOf(item);
            const body = (
              <>
                <span className="flex items-center justify-between gap-2">
                  <span className="mi text-xs">{t(`source.${item.source}`)}</span>
                  {when ? (
                    <span className="font-ft-display text-base leading-none">{when}</span>
                  ) : null}
                </span>
                <span className="text-sm font-bold leading-snug">{item.title}</span>
                {item.url ? (
                  <span className="font-ft-ui text-xs font-extrabold uppercase tracking-[0.06em]">
                    {t(item.source === "torneos" ? "ctaTorneos" : "ctaGobierno")} →
                  </span>
                ) : null}
              </>
            );
            return (
              <li key={item.id} className="flex">
                {item.url ? (
                  <Link
                    href={item.url}
                    className={`ft-lift ${CARD} ${TONE[item.source]} w-full`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={`${CARD} ${TONE[item.source]} w-full`}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
