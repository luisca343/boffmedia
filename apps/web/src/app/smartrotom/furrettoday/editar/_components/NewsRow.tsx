import { useTranslations } from "next-intl";

import { ACCENT_BG } from "../../_utils/accents";
import type { FtArticle } from "../../_utils/article";
import { Button, Pill } from "../../_components/ui";

/** The row of the editor's list: section dot, headline, status chip, lead star. */
export function NewsRow({
  article,
  active,
  onSelect,
  onRequestDelete,
}: {
  article: FtArticle;
  active: boolean;
  onSelect: () => void;
  onRequestDelete: () => void;
}) {
  const t = useTranslations("furrettoday.newsRow");
  const ts = useTranslations("furrettoday.sectionNames");
  // Only a published article can lead its issue's cover.
  const leads = article.featured && article.published;

  return (
    <li
      className={[
        "rounded-ft-md relative flex items-stretch gap-1 transition-transform duration-150",
        active
          ? "border-ft-thick border-ft-ink bg-ft-yellow shadow-ft-pop-sm"
          : "border border-ft-ink/15 bg-white hover:bg-ft-yellow/10",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col gap-1 p-2.5 text-left"
      >
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`size-3 shrink-0 rounded-full border-2 border-ft-ink ${ACCENT_BG[article.accent]}`}
          />
          <span className="mi truncate text-ft-deck">{ts(article.section)}</span>
          {leads ? (
            <span
              role="img"
              aria-label={t("leadsAria", { issue: article.issue ?? 0 })}
              title={t("leadsAria", { issue: article.issue ?? 0 })}
              className="text-base leading-none"
            >
              ★
            </span>
          ) : null}
          <Pill variant={article.published ? "ok" : "warn"} className="ml-auto">
            {t(article.published ? "published" : "draft")}
          </Pill>
        </span>
        <span className="font-ft-display line-clamp-2 block text-lg leading-[1.05] text-ft-ink">
          {article.title}
        </span>
      </button>

      <Button
        variant="ghost"
        size="sm"
        iconOnly
        onClick={onRequestDelete}
        aria-label={t("deleteAria", { title: article.title })}
        className="self-center"
      >
        <span aria-hidden="true">🗑</span>
      </Button>
    </li>
  );
}
