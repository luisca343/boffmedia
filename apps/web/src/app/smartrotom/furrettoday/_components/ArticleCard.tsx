import Link from "next/link";
import { useTranslations } from "next-intl";

import { ACCENT_BG, ACCENT_ON } from "../_utils/accents";
import type { FtArticle } from "../_utils/article";
import { Card, HeroArt, Meta } from "./ui";

/** Where an article lives. One place, so no screen can invent a different URL. */
export function articleHref(id: number) {
  return `/smartrotom/furrettoday/leer/${id}`;
}

/** The section chip: 12px, the section's own spot colour. */
export function SectionChip({
  article,
  className,
}: {
  article: FtArticle;
  className?: string;
}) {
  const t = useTranslations("furrettoday.sectionNames");
  return (
    <span
      className={[
        "font-ft-ui border-ft inline-block self-start whitespace-nowrap rounded-ft-pill border-ft-ink",
        "px-2.5 py-0.5 text-xs font-bold uppercase tracking-[0.1em]",
        ACCENT_BG[article.accent],
        ACCENT_ON[article.accent],
        className ?? "",
      ].join(" ")}
    >
      {t(article.section)}
    </span>
  );
}

/**
 * The article card.
 * - `result`: picture, chip, headline, deck, byline (Secciones, Quiosco).
 * - `compact`: no picture, for «Y además».
 * The whole card is one link (>=44px by construction) and lifts without scaling.
 */
export function ArticleCard({
  article,
  variant = "result",
}: {
  article: FtArticle;
  variant?: "result" | "compact";
}) {
  const compact = variant === "compact";

  return (
    <Card className="ft-lift relative flex h-full flex-col overflow-hidden">
      {compact ? null : (
        <div className="border-ft relative h-[10rem] shrink-0 border-x-0 border-t-0 border-b-ft-ink">
          <HeroArt
            accent={article.accent}
            src={article.imageUrl}
            alt=""
            mascot={false}
            className="h-full w-full"
          />
        </div>
      )}

      <div className={`flex flex-grow flex-col gap-2 ${compact ? "p-4" : "p-5"}`}>
        <SectionChip article={article} />
        <h3
          className={`font-ft-display leading-none tracking-[0.02em] ${
            compact ? "text-[1.375rem]" : "text-[1.625rem]"
          }`}
        >
          <Link
            href={articleHref(article.id)}
            // Stretched link: the whole card is the hit target, but the accessible
            // name stays the headline rather than the card's whole contents.
            className="after:absolute after:inset-0 after:content-['']"
          >
            {article.title}
          </Link>
        </h3>

        {article.deck && !compact ? (
          <p className="font-ft-deck line-clamp-3 text-base italic text-ft-deck">
            {article.deck}
          </p>
        ) : null}

        <Meta className="mt-auto pt-1">
          {article.author ? `${article.author} · ` : ""}
          {article.readTime}
        </Meta>
      </div>
    </Card>
  );
}
