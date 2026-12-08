"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import { Button, Chip, Input } from "../../_components/ui";
import { FT_INK } from "../../_utils/accents";
import { SECTIONS, type FtSection } from "../../_utils/article";

/**
 * The pink masthead of the browse screen: search + the five section chips.
 * Both write straight into the parent's URL-synced state, so a chip click and a
 * keystroke behave exactly like landing on `?q=`/`?cat=` directly. The chips are
 * the fixed sections (not derived), each with its count, and scroll sideways
 * rather than wrap when the container is narrow.
 */
export function BrowseHero({
  query,
  onQueryChange,
  counts,
  activeSection,
  onSectionChange,
  totalCount,
  focusSearch,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  counts: Record<FtSection, number>;
  /** "all" or one of the five slugs. */
  activeSection: string;
  onSectionChange: (value: string) => void;
  totalCount: number;
  /** Focus the search field once (the header's search entry sets it). */
  focusSearch: boolean;
}) {
  const t = useTranslations("furrettoday.browseHero");
  const ts = useTranslations("furrettoday.sectionNames");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSearch) inputRef.current?.focus();
  }, [focusSearch]);

  return (
    <section className="border-ft relative overflow-hidden border-x-0 border-t-0 border-b-ft-ink bg-ft-pink text-ft-ink">
      <div
        className="ft-halftone-light absolute inset-0 opacity-20"
        aria-hidden="true"
      />
      <div className="ft-wrap relative py-12 ftc-600:py-8">
        <p className="mi">{t("eyebrow")}</p>
        <h1
          className="font-ft-display mb-3 mt-2 text-[clamp(3rem,9cqi,7rem)] leading-[0.9]"
          style={{ textShadow: `6px 6px 0 ${FT_INK}` }}
        >
          {t("titleStart")}{" "}
          <span className="inline-block -rotate-3">{t("titleTilt")}</span>{" "}
          {t("titleEnd")}
        </h1>
        <p className="font-ft-deck max-w-[45rem] text-[1.375rem] italic text-ft-ink ftc-600:text-lg">
          {t("description")}
        </p>

        <form
          onSubmit={(e) => e.preventDefault()}
          role="search"
          className="mt-6 flex max-w-[45rem] flex-wrap gap-2.5"
        >
          <Input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t("searchPh")}
            aria-label={t("searchAria")}
            size="lg"
            className="min-w-[12rem] flex-1 text-lg"
          />
          <Button type="submit" variant="ink" size="lg">
            {t("submit")}
          </Button>
        </form>

        <div className="ft-scroll mt-6 flex gap-2 overflow-x-auto pb-1.5">
          <Chip
            active={activeSection === "all"}
            onClick={() => onSectionChange("all")}
          >
            {t("allCount", { count: totalCount })}
          </Chip>
          {SECTIONS.map((s) => (
            <Chip
              key={s.id}
              active={activeSection === s.id}
              onClick={() => onSectionChange(s.id)}
            >
              {ts(s.id)} · {counts[s.id]}
            </Chip>
          ))}
        </div>
      </div>
    </section>
  );
}
