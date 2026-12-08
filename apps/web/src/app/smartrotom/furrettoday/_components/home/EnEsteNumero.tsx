"use client";

import { useTranslations } from "next-intl";

import type { FtContentsEntry } from "../../_utils/issue";
import { ContentsRow } from "../cover/Cover";

/** «En este número»: the issue's contents page. Renders nothing when empty. */
export function EnEsteNumero({
  entries,
  issue,
}: {
  entries: FtContentsEntry[];
  issue: number | null;
}) {
  const t = useTranslations("furrettoday.contents");
  if (entries.length === 0) return null;

  return (
    <section
      id="en-este-numero"
      aria-labelledby="ft-contents"
      className="border-x-0 border-t-0 border-b-[6px] border-ft-ink bg-ft-yellow py-6"
    >
      <div className="ft-wrap">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2
            id="ft-contents"
            className="font-ft-display ft-ink-stroke text-[2.875rem] leading-[0.95] text-white [text-shadow:4px_4px_0_rgb(var(--ft-ink))] ftc-1000:text-[2rem]"
          >
            {t("title")}
          </h2>
          {issue ? (
            <span className="font-ft-deck text-base font-semibold italic">
              {t("subtitle", { issue })}
            </span>
          ) : null}
        </div>
        <ul className="mt-4 grid grid-cols-3 gap-3.5 ftw-1700:grid-cols-4 ftw-2300:grid-cols-5 ftw-3200:grid-cols-6 ftc-1000:grid-cols-2 ftc-600:grid-cols-1">
          {entries.map((entry) => (
            <li key={entry.article.id}>
              <ContentsRow entry={entry} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
