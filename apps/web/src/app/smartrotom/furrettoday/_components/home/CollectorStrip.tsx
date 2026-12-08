"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { accentFor, ACCENT_HEX } from "../../_utils/accents";
import { useIssues } from "../../_hooks/queries";
import { FurretMascot, Pill, Skeleton } from "../ui";

/**
 * Back issues (`#coleccion`): derived server-side by grouping news on `issue`.
 * Each issue opens Quiosco at `?n=<issue>`. Quiosco passes `exclude` so the issue
 * being read is not offered again. Renders nothing when no issue is numbered yet,
 * rather than a fabricated archive.
 */
export function CollectorStrip({ exclude }: { exclude?: number | null }) {
  const t = useTranslations("furrettoday.collectorStrip");
  const { data, isLoading } = useIssues();
  const issues = (data ?? []).filter((i) => i.issue !== exclude);

  if (isLoading) {
    return (
      <section id="coleccion" className="ft-wrap py-8">
        <h2 className="font-ft-display text-[2.5rem] leading-none ftc-1000:text-3xl">{t("title")}</h2>
        <div className="mt-5 flex gap-4 overflow-hidden pb-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[17.5rem] w-[13.75rem] shrink-0" />
          ))}
        </div>
      </section>
    );
  }

  if (issues.length === 0) return null;

  return (
    <section id="coleccion" aria-labelledby="ft-collection" className="ft-wrap py-8">
      <p className="mi text-ft-pink-ink">{t("eyebrow")}</p>
      <h2 id="ft-collection" className="font-ft-display text-[2.5rem] leading-none ftc-1000:text-3xl">
        {t("title")}
      </h2>
      <ul className="ft-scroll mt-5 flex gap-4 overflow-x-auto pb-3">
        {issues.map((iss) => {
          const accent = accentFor(String(iss.issue));
          return (
            <li key={iss.issue} className="w-[13.75rem] shrink-0">
              <Link
                href={`/smartrotom/furrettoday/quiosco?n=${iss.issue}`}
                className="ft-lift border-ft rounded-ft-lg block min-h-11 overflow-hidden border-ft-ink bg-white shadow-ft-pop"
              >
                <span
                  className="border-ft relative flex h-[10rem] items-center justify-center border-x-0 border-t-0 border-b-ft-ink"
                  style={{
                    background: ACCENT_HEX[accent],
                    backgroundImage: "radial-gradient(#0b0b0f 1.4px, transparent 1.6px)",
                    backgroundSize: "12px 12px",
                  }}
                >
                  <FurretMascot role="mascot" size={130} style={{ transform: "rotate(-6deg)" }} />
                  <Pill variant="paper" className="absolute left-2.5 top-2.5">
                    {t("issueNumber", { issue: iss.issue })}
                  </Pill>
                </span>
                <span className="block p-3.5">
                  <span className="font-ft-display block text-[1.375rem] leading-none">
                    {iss.headline}
                  </span>
                  <span className="font-ft-ui mt-1 block text-[0.8125rem] font-medium uppercase tracking-[0.04em] text-ft-deck">
                    {t("articles", { count: iss.articles })}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
