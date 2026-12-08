"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { ACCENT_BG, ACCENT_ON } from "../../_utils/accents";
import { splitTitle, type FtArticle } from "../../_utils/article";
import type { FtContentsEntry } from "../../_utils/issue";
import { articleHref, SectionChip } from "../ArticleCard";
import { HeroArt, Sticker } from "../ui";

/**
 * The newsstand cover, shared by Portada, Quiosco and the editor's Vista previa.
 * Everything is props-driven: it never fetches and it never decides which
 * article leads (see `_utils/issue.ts`). With `interactive={false}` (the
 * preview, which shows UNSAVED values) nothing links anywhere.
 *
 * Layout follows the container (`ftc-*` variants on the `.ft-cq` root): three
 * columns above 1000px, a smaller star at 1000px, and at 600px the star goes on
 * top with the side lines in two columns.
 */

function Hit({
  article,
  interactive,
  className,
  children,
}: {
  article: FtArticle;
  interactive: boolean;
  className?: string;
  children: ReactNode;
}) {
  const cls = `block min-h-11 ${interactive ? "ft-lift" : ""} ${className ?? ""}`;
  return interactive ? (
    <Link href={articleHref(article.id)} className={cls}>
      {children}
    </Link>
  ) : (
    <div className={cls}>{children}</div>
  );
}

const FIG = "font-ft-display text-[92px] leading-[0.8] ftc-1000:text-[52px]";
const LAB = "font-ft-display text-[27px] leading-[0.95] ftc-1000:text-[18px]";
const DECK = "text-[15px] font-bold leading-tight ftc-1000:text-[12.5px]";

/**
 * One of the four side lines. `tone` only picks the look (a/c plain with a
 * figure, b a tilted card, d a black strip). A line is never empty: with a
 * figure + label it shows both, otherwise the headline carries it.
 */
export function SideLine({
  article,
  tone,
  interactive = true,
}: {
  article: FtArticle;
  tone: "a" | "b" | "c" | "d";
  interactive?: boolean;
}) {
  const hasFigure = Boolean(article.coverFigure && article.coverLabel);
  const label = hasFigure ? article.coverLabel : article.title;
  const right = tone === "c" || tone === "d";

  if (tone === "d") {
    const { big, rest } = splitTitle(article.title, article.bigWords);
    return (
      <Hit article={article} interactive={interactive} className="max-w-full">
        <span className="flex rotate-[1.5deg] flex-col items-end gap-0.5 bg-ft-ink px-3.5 pb-2 pt-2 text-right text-white shadow-[6px_6px_0_rgb(var(--ft-yellow))]">
          <span className={`${LAB} text-ft-yellow`}>{hasFigure ? article.coverFigure : big}</span>
          <span className={LAB}>{hasFigure ? article.coverLabel : rest}</span>
        </span>
      </Hit>
    );
  }

  if (tone === "b") {
    return (
      <Hit article={article} interactive={interactive} className="max-w-full">
        <span className="flex -rotate-[1.5deg] items-center gap-2.5 border-4 border-ft-ink bg-white px-3 pb-2 pt-1.5 shadow-[6px_6px_0_rgb(var(--ft-cyan))]">
          {hasFigure ? (
            <span className={`${FIG} ft-ink-stroke text-ft-pink`}>{article.coverFigure}</span>
          ) : null}
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className={LAB}>{label}</span>
            <span className={`${DECK} line-clamp-2`}>{article.deck}</span>
          </span>
        </span>
      </Hit>
    );
  }

  return (
    <Hit article={article} interactive={interactive} className="max-w-full">
      <span
        className={`flex items-center gap-2.5 ${right ? "flex-row-reverse text-right" : ""}`}
      >
        {hasFigure ? (
          <span
            className={`${FIG} ft-ink-stroke ${right ? "text-ft-yellow" : "text-white"} [text-shadow:5px_5px_0_rgb(var(--ft-ink))]`}
          >
            {article.coverFigure}
          </span>
        ) : null}
        <span className={`flex min-w-0 flex-col gap-0.5 ${right ? "items-end" : "items-start"}`}>
          <SectionChip article={article} />
          <span className={LAB}>{label}</span>
          <span className={`${DECK} line-clamp-2`}>{article.deck}</span>
        </span>
      </span>
    </Hit>
  );
}

/** One row of «En este número»: page number, section, headline. >=44px. */
export function ContentsRow({
  entry,
  interactive = true,
}: {
  entry: FtContentsEntry;
  interactive?: boolean;
}) {
  const t = useTranslations("furrettoday.sectionNames");
  const { article, k } = entry;
  return (
    <Hit article={article} interactive={interactive}>
      <span className="border-ft rounded-ft-md grid min-h-[4.5rem] grid-cols-[3.125rem_minmax(0,1fr)] items-center gap-2.5 border-ft-ink bg-white py-2 pl-2 pr-3 shadow-ft-pop-sm">
        <span
          className={`font-ft-display border-ft grid size-[3.125rem] place-items-center rounded-full border-ft-ink text-2xl ${ACCENT_BG[article.accent]} ${ACCENT_ON[article.accent]}`}
        >
          {String(k).padStart(2, "0")}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="mi text-ft-deck">{t(article.section)}</span>
          <span className="text-sm font-bold leading-snug">{article.title}</span>
        </span>
      </span>
    </Hit>
  );
}

/**
 * The cover. `lead` is the star story; `sides` are up to four side lines
 * (left a, b; right c, d). A missing side simply leaves its slot out.
 */
export function Cover({
  issue,
  dateline,
  lead,
  sides,
  interactive = true,
}: {
  issue: number | null;
  dateline: string;
  lead: FtArticle;
  sides: FtArticle[];
  interactive?: boolean;
}) {
  const t = useTranslations("furrettoday.cover");
  const { big, rest } = splitTitle(lead.title, lead.bigWords);
  const [a, b, c, d] = sides;

  return (
    <section
      aria-label={issue ? t("label", { issue }) : t("labelNoIssue")}
      className="relative overflow-hidden border-x-0 border-t-0 border-b-[6px] border-ft-ink bg-ft-pink"
    >
      <div
        aria-hidden="true"
        className="ft-halftone absolute left-1/2 top-12 aspect-square w-[min(760px,120cqi)] -translate-x-1/2 rounded-full ftw-1700:top-[62px] ftw-1700:w-[990px] ftw-2300:top-[74px] ftw-2300:w-[1180px] ftw-3200:top-24 ftw-3200:w-[1520px] bg-ft-cyan opacity-70"
      />
      {/* One poster: keeps the 1180px design width and zooms as a whole on big screens. */}
      <div className="relative mx-auto w-full max-w-[1180px] px-6 pb-6 pt-3 ftw-1700:[zoom:1.2] ftw-2300:[zoom:1.55] ftw-3200:[zoom:2]">
        <p
          aria-hidden="true"
          className="font-ft-display ft-ink-stroke text-center text-[min(176px,14.5cqi)] leading-[0.84] text-white [text-shadow:8px_8px_0_rgb(var(--ft-ink))] ftc-1000:text-[min(112px,14.5cqi)]"
        >
          FURRET <span className="text-ft-yellow">TODAY</span>
        </p>
        <p className="mi mt-1 text-center">
          {issue ? t("issueLine", { issue, dateline }) : dateline}
        </p>

        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_400px_minmax(0,1fr)] items-start gap-x-8 gap-y-4 ftc-1000:grid-cols-[minmax(0,1fr)_220px_minmax(0,1fr)] ftc-1000:gap-x-4 ftc-600:grid-cols-2">
          <div className="flex flex-col items-start gap-4 pt-6 ftc-600:pt-0">
            {a ? <SideLine article={a} tone="a" interactive={interactive} /> : null}
            {b ? <SideLine article={b} tone="b" interactive={interactive} /> : null}
          </div>

          <div className="relative z-[2] ftc-600:order-first ftc-600:col-span-2 ftc-600:mx-auto ftc-600:w-[min(300px,74cqi)]">
            <Hit article={lead} interactive={interactive}>
              <div className="relative flex flex-col items-center">
                <div className="aspect-[1/1.08] w-full overflow-hidden rounded-t-full rounded-b-[26px] bg-ft-yellow shadow-[0_0_0_6px_#fff,0_0_0_11px_rgb(var(--ft-ink)),9px_11px_0_11px_rgb(var(--ft-ink))]">
                  <HeroArt
                    accent={lead.accent}
                    src={lead.imageUrl}
                    alt=""
                    className="h-full w-full"
                  />
                </div>
                {lead.exclusive ? (
                  <Sticker className="absolute -right-[12%] top-[26%] rotate-[10deg] text-[22px] ftc-1000:text-base">
                    {t("exclusive")}
                  </Sticker>
                ) : null}
                <span className="relative -mt-9 flex w-[160%] flex-col items-center gap-1.5 ftc-1000:-mt-6 ftc-600:w-full">
                  <h2
                    className="font-ft-display ft-ink-stroke text-center text-[58px] leading-[0.92] text-ft-yellow [text-shadow:5px_5px_0_rgb(var(--ft-ink))] ftc-1000:text-[33px]"
                  >
                    {big}
                  </h2>
                  {rest ? (
                    <span className="font-ft-display -rotate-1 bg-ft-ink px-3 py-1 text-center text-[22px] leading-[1.08] text-white ftc-1000:text-[15px]">
                      {rest}
                    </span>
                  ) : null}
                </span>
              </div>
            </Hit>
          </div>

          <div className="flex flex-col items-end gap-4 pt-6 ftc-600:pt-0">
            {c ? <SideLine article={c} tone="c" interactive={interactive} /> : null}
            {d ? <SideLine article={d} tone="d" interactive={interactive} /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
