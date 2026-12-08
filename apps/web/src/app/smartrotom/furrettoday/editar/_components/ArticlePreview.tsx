"use client";

import { useTranslations } from "next-intl";

import { Cover, ContentsRow, SideLine } from "../../_components/cover/Cover";
import type { FtArticle } from "../../_utils/article";
import { ArticleExtras } from "../../leer/[id]/_components/ArticleExtras";

/**
 * «Vista previa»: how the UNSAVED form values will look on the cover, as the
 * lead star, as a side line and as a contents row. Reuses the real cover
 * components, with links off, so the preview cannot drift from the page.
 * The wrapper is its own `ft` container so the cover answers to this pane's
 * width, not the whole app's.
 */
export function ArticlePreview({ article }: { article: FtArticle }) {
  const t = useTranslations("furrettoday.preview");
  return (
    <div className="ft-cq grid gap-5 px-5 py-4">
      <p className="mi text-ft-deck">{t("note")}</p>

      <div className="overflow-hidden rounded-ft-md border-ft border-ft-ink">
        <Cover
          issue={article.issue}
          dateline={article.dateline}
          lead={article}
          sides={[]}
          interactive={false}
        />
      </div>

      {article.aside || article.eventAt ? (
        <div>
          <p className="mi mb-2 text-ft-pink-ink">{t("extras")}</p>
          <ArticleExtras article={article} />
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-5 ftc-640:grid-cols-1">
        <div>
          <p className="mi mb-2 text-ft-pink-ink">{t("asSideLine")}</p>
          <div className="rounded-ft-md border-ft border-ft-ink bg-ft-pink p-4">
            <SideLine article={article} tone="a" interactive={false} />
          </div>
        </div>
        <div>
          <p className="mi mb-2 text-ft-pink-ink">{t("asContents")}</p>
          <ContentsRow entry={{ article, k: 1 }} interactive={false} />
        </div>
      </div>
    </div>
  );
}
