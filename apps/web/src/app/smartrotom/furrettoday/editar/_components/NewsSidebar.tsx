"use client";

import { useTranslations } from "next-intl";

import type { FtArticle } from "../../_utils/article";
import { Button, CardFlat, Chip, FurretMascot, Input, Meta } from "../../_components/ui";
import { NewsRow } from "./NewsRow";

export type StatusFilter = "all" | "featured" | "published" | "draft";

const FILTERS: { id: StatusFilter; labelKey: string }[] = [
  { id: "all", labelKey: "filterAll" },
  { id: "featured", labelKey: "filterFeatured" },
  { id: "published", labelKey: "filterPublished" },
  { id: "draft", labelKey: "filterDraft" },
];

/**
 * The list rail. It scrolls on its own so the editor beside it keeps its place,
 * also at 854x432. `articles` is already filtered/sorted by the caller.
 */
export function NewsSidebar({
  total,
  articles,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  selectedId,
  onSelect,
  onNew,
  onRequestDelete,
}: {
  total: number;
  articles: FtArticle[];
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onNew: () => void;
  onRequestDelete: (id: number) => void;
}) {
  const t = useTranslations("furrettoday.newsSidebar");
  return (
    <CardFlat className="sticky top-2 flex max-h-[calc(100vh-1rem)] flex-col overflow-hidden ftc-600:static ftc-600:max-h-none">
      <div className="border-ft border-x-0 border-t-0 border-b-ft-ink bg-ft-pink p-3 text-ft-ink">
        <div className="mb-2 flex items-center justify-between">
          <span className="mi text-ft-ink">{t("title")}</span>
          <Meta className="text-ft-ink">
            {articles.length}/{total}
          </Meta>
        </div>
        <Button variant="ink" size="md" className="w-full justify-center" onClick={onNew}>
          {t("new")}
        </Button>
      </div>

      <div className="border-t-ft-hair border-dashed border-ft-ink p-3">
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("searchPh")}
          aria-label={t("searchAria")}
          className="w-full"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Chip
              key={f.id}
              active={statusFilter === f.id}
              onClick={() => onStatusFilterChange(f.id)}
            >
              {t(f.labelKey)}
            </Chip>
          ))}
        </div>
      </div>

      <div className="ft-scroll min-h-0 flex-grow overflow-y-auto">
        {articles.length === 0 ? (
          <div className="p-6 text-center">
            <FurretMascot role="empty" size={80} className="mx-auto" />
            <div className="font-ft-display mt-1.5 text-xl">{t("emptyTitle")}</div>
            <p className="text-sm">{t("emptyMessage")}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2 p-2">
            {articles.map((a) => (
              <NewsRow
                key={a.id}
                article={a}
                active={a.id === selectedId}
                onSelect={() => onSelect(a.id)}
                onRequestDelete={() => onRequestDelete(a.id)}
              />
            ))}
          </ul>
        )}
      </div>
    </CardFlat>
  );
}
