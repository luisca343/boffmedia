"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { ArticleCard } from "../_components/ArticleCard";
import { useNewsroom } from "../_hooks/queries";
import {
  matchesQuery,
  SECTIONS,
  type FtArticle,
  type FtSection,
} from "../_utils/article";
import { Button, FurretMascot, Select, Skeleton } from "../_components/ui";
import { BrowseHero } from "./_components/BrowseHero";

type SortKey = "recent" | "claps" | "issue";

/**
 * Mirrors a query-string param into local state so the search box feels
 * instant while typing, then pushes the value into the URL with `replace`
 * (no history spam).
 */
function useUrlParam(key: string, fallback: string) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const urlValue = searchParams.get(key) ?? fallback;
  const [value, setLocalValue] = useState(urlValue);

  useEffect(() => {
    setLocalValue(urlValue);
  }, [urlValue]);

  const setValue = useCallback(
    (next: string) => {
      setLocalValue(next);
      const params = new URLSearchParams(searchParams.toString());
      if (next && next !== fallback) params.set(key, next);
      else params.delete(key);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router, key, fallback],
  );

  return [value, setValue] as const;
}

function sortArticles(articles: FtArticle[], sort: SortKey): FtArticle[] {
  const list = [...articles];
  if (sort === "claps") return list.sort((a, b) => b.claps - a.claps);
  if (sort === "issue")
    return list.sort((a, b) => (b.issue ?? -1) - (a.issue ?? -1));
  return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

function BrowseScreen() {
  const t = useTranslations("furrettoday.browse");
  const ts = useTranslations("furrettoday.sectionNames");
  const searchParams = useSearchParams();
  const [query, setQuery] = useUrlParam("q", "");
  const [rawSection, setActiveSection] = useUrlParam("cat", "all");
  // A stale or hand-typed `?cat=` is the whole list, not a missing translation.
  const activeSection = SECTIONS.some((s) => s.id === rawSection) ? rawSection : "all";
  const [sort, setSort] = useState<SortKey>("recent");
  const { articles, isLoading, error } = useNewsroom();

  const browsable = useMemo(
    () => articles.filter((a) => a.published),
    [articles],
  );

  const counts = useMemo(() => {
    const out = Object.fromEntries(SECTIONS.map((s) => [s.id, 0])) as Record<FtSection, number>;
    for (const a of browsable) out[a.section] += 1;
    return out;
  }, [browsable]);

  const filtered = useMemo(() => {
    const list = browsable.filter(
      (a) =>
        (activeSection === "all" || a.section === activeSection) &&
        matchesQuery(a, query, ts(a.section)),
    );
    return sortArticles(list, sort);
  }, [browsable, activeSection, query, sort, ts]);

  if (error) throw error;

  if (isLoading) {
    return (
      <div aria-busy="true" className="ft-wrap py-14">
        <Skeleton className="h-14 w-2/3" />
        <div className="mt-8 grid grid-cols-3 gap-6 ftw-1700:grid-cols-4 ftw-2300:grid-cols-5 ftw-3200:grid-cols-6 ftc-600:grid-cols-1">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  const sectionLabel = activeSection === "all" ? t("allSections") : ts(activeSection);

  return (
    <div>
      <BrowseHero
        query={query}
        onQueryChange={setQuery}
        counts={counts}
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        totalCount={browsable.length}
        focusSearch={searchParams.get("focus") === "search"}
      />

      <section className="ft-wrap pb-4 pt-8">
        <div className="border-ft flex flex-wrap items-end justify-between gap-4 border-x-0 border-t-0 border-b-ft-ink pb-3">
          <div>
            <p className="mi text-ft-pink-ink">{t("resultsEyebrow")}</p>
            <h2 className="font-ft-display mt-1 text-[clamp(2rem,5cqi,3.25rem)] leading-none">
              {t("resultsCount", { count: filtered.length, category: sectionLabel })}
            </h2>
          </div>
          <label className="flex items-center gap-2">
            <span className="font-ft-ui text-[0.8125rem] font-medium uppercase tracking-[0.04em] text-ft-deck">
              {t("sort")}
            </span>
            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label={t("sortAria")}
              className="w-auto"
            >
              <option value="recent">{t("sortRecent")}</option>
              <option value="claps">{t("sortClaps")}</option>
              <option value="issue">{t("sortIssue")}</option>
            </Select>
          </label>
        </div>
      </section>

      <section className="ft-wrap pb-12 pt-2">
        {filtered.length === 0 ? (
          <div
            role="status"
            className="border-ft rounded-ft-lg border-ft-ink bg-ft-yellow p-6 text-center shadow-ft-pop sm:p-10"
          >
            <FurretMascot role="empty" size={120} className="mx-auto" />
            <h3 className="font-ft-display mt-2 text-[2.25rem] leading-none">
              {t("emptyTitle")}
            </h3>
            <p className="font-ft-deck mx-auto mt-2 max-w-[30rem] text-xl italic text-ft-ink/85">
              {query.trim()
                ? t("emptyWithQuery", { query: query.trim() })
                : t("emptyMessage")}
            </p>
            <Button
              variant="accent"
              size="lg"
              className="mt-5"
              onClick={() => {
                setQuery("");
                setActiveSection("all");
              }}
            >
              {t("resetSearch")}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-6 ftw-1700:grid-cols-4 ftw-2300:grid-cols-5 ftw-3200:grid-cols-6 ftc-1000:grid-cols-2 ftc-600:grid-cols-1">
            {filtered.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * `useSearchParams` opts its subtree into Suspense at build time: without this
 * boundary `next build` fails even though the route is fully client-rendered.
 */
export default function SeccionesPage() {
  return (
    <Suspense
      fallback={
        <div className="ft-wrap py-14">
          <Skeleton className="h-14 w-2/3" />
        </div>
      }
    >
      <BrowseScreen />
    </Suspense>
  );
}
