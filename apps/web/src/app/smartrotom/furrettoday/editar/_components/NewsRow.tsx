import { useTranslations } from "next-intl";

import type { FtArticle } from "../../_utils/article";
import { Button, Meta, Pill, Toggle } from "../../_components/ui";

/** Status pill tone/label, derived from the two real flags — never a third state. */
function statusOf(article: FtArticle) {
  if (article.featured) return { labelKey: "featured", variant: "accent" as const };
  if (article.published) return { labelKey: "published", variant: "ok" as const };
  return { labelKey: "draft", variant: "warn" as const };
}

export function NewsRow({
  article,
  active,
  onSelect,
  onTogglePublished,
  onToggleFeatured,
  onRequestDelete,
  busy = false,
}: {
  article: FtArticle;
  active: boolean;
  onSelect: () => void;
  onTogglePublished: () => void;
  onToggleFeatured: () => void;
  onRequestDelete: () => void;
  busy?: boolean;
}) {
  const t = useTranslations("furrettoday.newsRow");
  const status = statusOf(article);

  return (
    <li
      className={[
        "rounded-ft-md relative p-3.5 transition-transform duration-150",
        active
          ? "border-ft-thick border-ft-ink bg-ft-yellow shadow-ft-pop -translate-x-px -translate-y-px"
          : "border border-ft-ink/15 bg-white hover:bg-ft-yellow/10",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className="block w-full cursor-pointer text-left after:absolute after:inset-0 after:content-['']"
      >
        <span className="mb-1.5 flex items-center justify-between gap-2">
          <Pill variant={status.variant}>{t(status.labelKey)}</Pill>
          <Meta className="text-[0.6875rem] text-ft-ink/70">{article.datelineShort}</Meta>
        </span>

        <span className="font-ft-display line-clamp-2 block text-lg leading-[1.05] text-ft-ink">
          {article.title}
        </span>

        <Meta className="mt-1 block text-[0.6875rem] text-ft-ink/70">
          {article.author ? `${article.author} · ` : ""}
          {article.readTime}
        </Meta>
      </button>

      <div className="relative z-10 mt-2.5 flex flex-wrap items-center gap-1.5">
        <Toggle
          checked={article.published}
          label={t("togglePublished")}
          variant="cyan"
          onChange={onTogglePublished}
          disabled={busy}
        />
        <Toggle
          checked={article.featured}
          label={t("toggleFeatured")}
          variant="pink"
          onChange={onToggleFeatured}
          disabled={busy}
        />
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          onClick={onRequestDelete}
          disabled={busy}
          aria-label={t("deleteAria", { title: article.title })}
          className="ml-auto"
        >
          <span aria-hidden="true">🗑</span>
        </Button>
      </div>
    </li>
  );
}
