import { useLocale } from "next-intl";

import { SectionChip } from "../../../_components/ArticleCard";
import { Avatar, Meta } from "../../../_components/ui";
import { ACCENT_HEX } from "../../../_utils/accents";
import { longDateOf, splitTitle, type FtArticle } from "../../../_utils/article";

/**
 * The title block: section chip, headline (the cover's big/rest split), deck,
 * byline, folio and read time. `author`/`authorRole`/`issue` are nullable on
 * every pre-existing row, so each is gated on its own and an article without
 * them still prints, never a placeholder name.
 */
export function ArticleHeader({
  article,
  folio,
}: {
  article: FtArticle;
  /** «Nº 5 · pág. 03», from the article's place in its issue; null when it has none. */
  folio: string | null;
}) {
  const locale = useLocale();
  const { big, rest } = splitTitle(article.title, article.bigWords);

  return (
    <header className="border-ft relative overflow-hidden border-x-0 border-t-0 border-b-ft-ink bg-ft-paper">
      <div className="ft-halftone absolute inset-0 opacity-10" aria-hidden="true" />
      <div className="ft-wrap relative max-w-[55rem] py-10 ftw-2300:max-w-[86rem] ftw-2300:py-14 ftc-600:py-6">
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
          <SectionChip article={article} />
          {folio ? <span className="mi text-ft-deck">{folio}</span> : null}
          <Meta>{longDateOf(article.createdAt, locale)}</Meta>
          <Meta>·</Meta>
          <Meta>{article.readTime}</Meta>
        </div>

        <h1
          className="font-ft-display mb-4 pb-2 text-[clamp(2.5rem,7.2cqi,5.5rem)] leading-[0.96] ftw-2300:text-[7rem]"
          style={{ textShadow: `5px 5px 0 ${ACCENT_HEX.pink}` }}
        >
          {rest ? (
            <>
              <span>{big}</span> <span className="text-ft-deck">{rest}</span>
            </>
          ) : (
            big
          )}
        </h1>

        {article.deck ? (
          <p className="font-ft-deck max-w-[47.5rem] text-[clamp(1.25rem,2.2cqi,1.625rem)] italic ftw-2300:max-w-[60rem] ftw-2300:text-[2rem] text-ft-deck">
            {article.deck}
          </p>
        ) : null}

        {article.author ? (
          <div className="mt-5 flex flex-wrap items-center gap-3.5">
            <Avatar name={article.author} size={56} />
            <div>
              <div className="font-ft-deck text-lg italic">{article.author}</div>
              {article.authorRole ? <Meta className="block">{article.authorRole}</Meta> : null}
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}
