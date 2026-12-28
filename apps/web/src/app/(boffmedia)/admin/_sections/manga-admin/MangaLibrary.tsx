"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button, Checkbox, Empty, Icon, Input, LoadingState, PackListItem, SearchInput, StatusTag, Table } from "@boffmedia/ui";
import { cn } from "@/lib/utils";
import { ScrapeService, type ChapterPageInfo } from "@/services/api/boffmedia/scrapeService";
import { apiAuthedAutoGET } from "@/services/boffAPI";
import { useMangaStore } from "@/stores/useMangaStore";
import { AvFrame, AvSidePanel, AvToolbar } from "../../_components/ui/av-frame";
import { AvAction, AvMoreMenu, AvProgressBar, AvRowActions, AvStateIcon } from "../../_components/ui/av-kit";
import { MgCover, MgPanes, MgSeriesHead } from "./ui/mg-kit";
import MangaMetadataForm from "./MangaMetadataForm";

interface BulkState {
  total: number;
  done: number;
  currentSlug: string | null;
  errors: string[];
  finished: boolean;
}

const NO_PAGES: ChapterPageInfo[] = [];
const NO_EXCLUSIONS: number[] = [];

/** How each series is followed, as set in the manga settings. */
const FOLLOW_ICON = { ongoing: "play", completed: "check", hiatus: "pause" } as const;
type FollowStatus = keyof typeof FOLLOW_ICON;

/* ---- page picker ----------------------------------------------------------- */

function PagePicker({ seriesSlug, chapterSlug, isLoading, hasError }: {
  seriesSlug: string;
  chapterSlug: string;
  isLoading: boolean;
  hasError: boolean;
}) {
  const t = useTranslations("admin.manga.library");

  const chapterPages = useMangaStore((s) => s.chapterPages[chapterSlug] ?? NO_PAGES);
  const togglePage = useMangaStore((s) => s.togglePage);
  const setPages = useMangaStore((s) => s.setPages);
  const excludedArr = useMangaStore((s) => s.pageSelections[chapterSlug] ?? NO_EXCLUSIONS);
  const excludedSet = useMemo(() => new Set<number>(excludedArr), [excludedArr]);

  const keepAll = () => setPages(chapterSlug, []);
  const excludeAll = () => setPages(chapterSlug, chapterPages.map((p) => p.index));
  const invertSelection = () =>
    setPages(chapterSlug, chapterPages.map((p) => p.index).filter((i) => !excludedSet.has(i)));

  if (isLoading) return <LoadingState size="panel" />;
  if (hasError) return <p className="font-body text-14 text-bad-text">{t("pagesError")}</p>;
  if (chapterPages.length === 0) return <p className="font-body text-14 text-txt-muted">{t("noPages")}</p>;

  return (
    <div className="pb-5">
      <p className="mb-3 font-body text-14 text-txt" role="status">
        {t("includedOfN", { included: chapterPages.length - excludedSet.size, total: chapterPages.length })}
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={keepAll}>{t("includeAll")}</Button>
        <Button size="sm" onClick={excludeAll}>{t("excludeAll")}</Button>
        <Button size="sm" onClick={invertSelection}>{t("invert")}</Button>
      </div>
      <div role="group" aria-label={t("pages")} className="grid grid-cols-4 gap-2">
        {chapterPages.map((page) => {
          const excluded = excludedSet.has(page.index);
          return (
            <button
              key={page.index}
              type="button"
              onClick={() => togglePage(chapterSlug, page.index)}
              className="focus-ring group/page text-center"
              aria-label={t("includePage", { n: page.index + 1 })}
              aria-pressed={!excluded}
            >
              <span className={cn(
                "relative grid aspect-[2/3] place-items-center overflow-hidden border border-solid bg-panel-2",
                excluded ? "border-bad" : "border-line group-hover/page:border-line-2",
              )}>
                <img
                  src={ScrapeService.getChapterImageUrl(seriesSlug, chapterSlug, page.index)}
                  alt=""
                  className={cn("absolute inset-0 size-full object-cover", excluded && "opacity-25")}
                  loading="lazy"
                />
                {excluded && <Icon name="eyeOff" size={20} className="relative text-bad" aria-hidden />}
              </span>
              <span className={cn("mt-1 block font-body text-13 tabular-nums", excluded ? "text-bad-text line-through" : "text-txt-muted")}>
                {page.index + 1}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---- main ------------------------------------------------------------------ */

function MangaLibraryInner() {
  const t = useTranslations("admin.manga.library");
  const tConfig = useTranslations("admin.manga.config");
  const [refreshingLibrary, setRefreshingLibrary] = useState(false);
  const [errorRefreshing, setErrorRefreshing] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const library = useMangaStore((s) => s.library);
  const setLibrary = useMangaStore((s) => s.setLibrary);
  const clearSelectionsForSeries = useMangaStore((s) => s.clearSelectionsForSeries);
  const clearChapterPagesForSeries = useMangaStore((s) => s.clearChapterPagesForSeries);
  const chapterPagesMap = useMangaStore((s) => s.chapterPages);
  const pageSelections = useMangaStore((s) => s.pageSelections);
  const seriesMetadata = useMangaStore((s) => s.seriesMetadata);

  const seriesSlug = searchParams.get("series");
  const selectedSeries = library?.series.find((s) => s.slug === seriesSlug) ?? null;

  const [loadingLibrary, setLoadingLibrary] = useState(!library);
  const [query, setQuery] = useState("");
  /** What the side panel shows: the series' metadata, or the pages of a chapter. */
  const [panel, setPanel] = useState<{ kind: "metadata" } | { kind: "pages"; chapter: string } | null>(null);
  const [loadingChapters, setLoadingChapters] = useState<Set<string>>(new Set());
  const [errorChapters, setErrorChapters] = useState<Set<string>>(new Set());
  const [selectedChapters, setSelectedChapters] = useState<Set<string>>(new Set());
  const [converted, setConverted] = useState<Map<string, Set<string>>>(new Map());
  const [bulk, setBulk] = useState<BulkState | null>(null);
  const [includeCover, setIncludeCover] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [removeFirst, setRemoveFirst] = useState(0);
  const [removeLast, setRemoveLast] = useState(0);
  const [patching, setPatching] = useState(false);
  const [patchResult, setPatchResult] = useState<{ updated: number; total: number } | null>(null);

  // Only decorates the list: without it the names and counts are still right.
  const [follow, setFollow] = useState<Record<string, { status?: FollowStatus }>>({});
  useEffect(() => {
    apiAuthedAutoGET<{ series: Record<string, { status?: FollowStatus }> }>("/boffmedia/herramientas/scrape/manga/config").then((res) => {
      if (res.success && res.data) setFollow(res.data.series ?? {});
    });
  }, []);

  const prevSeriesRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevSeriesRef.current !== seriesSlug) {
      setPanel(null);
      setSelectedChapters(new Set());
      setBulk(null);
      setPatchResult(null);
    }
    prevSeriesRef.current = seriesSlug;
  }, [seriesSlug]);

  useEffect(() => {
    if (library) { setLoadingLibrary(false); return; }
    setLoadingLibrary(true);
    ScrapeService.getLocalMangaLibrary().then((res) => {
      if (res.success && res.data) setLibrary(res.data);
      setLoadingLibrary(false);
    });
  }, [library, setLibrary]);

  function openSeries(slug: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("series", slug);
    params.delete("chapter");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function goToLibrary() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("series");
    params.delete("chapter");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  async function openPages(chapterSlug: string) {
    setPanel({ kind: "pages", chapter: chapterSlug });
    if (!chapterPagesMap[chapterSlug]) {
      setLoadingChapters((prev) => new Set([...prev, chapterSlug]));
      setErrorChapters((prev) => { const next = new Set(prev); next.delete(chapterSlug); return next; });
      const res = await ScrapeService.getChapterPageList(seriesSlug!, chapterSlug);
      setLoadingChapters((prev) => { const next = new Set(prev); next.delete(chapterSlug); return next; });
      if (res.success && res.data) useMangaStore.getState().setChapterPages(chapterSlug, res.data);
      else setErrorChapters((prev) => new Set([...prev, chapterSlug]));
    }
  }

  function toggleChapterSelect(slug: string) {
    setSelectedChapters((prev) => {
      const next = new Set(prev);
      next.has(slug) ? next.delete(slug) : next.add(slug);
      return next;
    });
  }

  function toggleSelectAll() {
    if (!selectedSeries) return;
    const allSlugs = selectedSeries.chapters.map((c) => c.slug);
    setSelectedChapters(selectedChapters.size === allSlugs.length ? new Set() : new Set(allSlugs));
  }

  function markConverted(series: string, slug: string) {
    setConverted((prev) => {
      const next = new Map(prev);
      const slugs = new Set(next.get(series) ?? []);
      slugs.add(slug);
      next.set(series, slugs);
      return next;
    });
  }

  function refreshLibrary() {
    ScrapeService.getLocalMangaLibrary().then((r) => {
      if (r.success && r.data) setLibrary(r.data);
    });
  }

  async function handleBulkExport() {
    if (!selectedSeries || selectedChapters.size === 0) return;
    const chapters = selectedSeries.chapters.filter((c) => selectedChapters.has(c.slug));
    setBulk({ total: chapters.length, done: 0, currentSlug: null, errors: [], finished: false });

    for (const ch of chapters) {
      setBulk((prev) => prev ? { ...prev, currentSlug: ch.slug } : prev);

      const storedExcluded = pageSelections[ch.slug] ?? [];
      let excludePages = storedExcluded;
      if (storedExcluded.length === 0 && (removeFirst > 0 || removeLast > 0)) {
        const totalPgs = chapterPagesMap[ch.slug]?.length ?? ch.imageCount;
        const exc = new Set<number>();
        for (let i = 0; i < Math.min(removeFirst, totalPgs); i++) exc.add(i);
        for (let i = Math.max(0, totalPgs - removeLast); i < totalPgs; i++) exc.add(i);
        excludePages = Array.from(exc);
      }

      const res = await ScrapeService.convertMangaChapter(
        selectedSeries.slug, ch.slug, excludePages, includeCover,
        seriesMetadata[selectedSeries.slug],
      ).catch(() => null);

      if (res?.success) markConverted(selectedSeries.slug, ch.slug);
      setBulk((prev) => prev ? {
        ...prev,
        done: prev.done + 1,
        errors: res?.success ? prev.errors : [...prev.errors, ch.slug],
      } : prev);
    }

    setBulk((prev) => prev ? { ...prev, currentSlug: null, finished: true } : prev);
    refreshLibrary();
  }

  async function handlePatchMetadata(slugs?: string[]) {
    if (!selectedSeries) return;
    const meta = seriesMetadata[selectedSeries.slug] ?? {};
    const convertedSet = converted.get(selectedSeries.slug) ?? new Set<string>();
    const targetSlugs = slugs ?? selectedSeries.chapters
      .filter((c) => c.hasEpub || convertedSet.has(c.slug))
      .map((c) => c.slug);
    if (targetSlugs.length === 0) return;
    setPatching(true);
    setPatchResult(null);
    const res = await ScrapeService.patchEpubMetadata(selectedSeries.slug, targetSlugs, meta).catch(() => null);
    if (res?.success && res.data) setPatchResult({ updated: res.data.updated, total: res.data.results.length });
    setPatching(false);
  }

  const exportSummary = useMemo(() => {
    if (!selectedSeries || selectedChapters.size === 0) return null;
    const chapters = selectedSeries.chapters.filter((c) => selectedChapters.has(c.slug));
    let totalIncluded = 0, totalPages = 0;
    for (const ch of chapters) {
      const pages = chapterPagesMap[ch.slug];
      const excluded = new Set<number>(pageSelections[ch.slug] ?? []);
      if (pages) {
        totalPages += pages.length;
        totalIncluded += pages.length - excluded.size;
      } else {
        totalPages += ch.imageCount;
        totalIncluded += ch.imageCount;
      }
    }
    return { count: chapters.length, totalIncluded, totalPages };
  }, [selectedChapters, selectedSeries, chapterPagesMap, pageSelections]);

  const allEpubOnly = selectedSeries !== null && selectedChapters.size > 0 &&
    [...selectedChapters].every((slug) => {
      const ch = selectedSeries.chapters.find((c) => c.slug === slug);
      return ch && ch.hasEpub && !ch.hasCbz && !converted.get(selectedSeries.slug)?.has(slug);
    });

  const doRefresh = async (clearSeries?: string) => {
    setRefreshingLibrary(true);
    setErrorRefreshing(false);
    try {
      const res = await ScrapeService.getLocalMangaLibrary();
      if (res.success && res.data) {
        setLibrary(res.data);
        if (clearSeries) {
          clearSelectionsForSeries(clearSeries);
          clearChapterPagesForSeries(clearSeries);
        }
      } else setErrorRefreshing(true);
    } catch {
      setErrorRefreshing(true);
    } finally {
      setRefreshingLibrary(false);
    }
  };

  const convertedSet = converted.get(selectedSeries?.slug ?? "") ?? new Set<string>();
  const hasEpub = (c: { slug: string; hasEpub: boolean }) => c.hasEpub || convertedSet.has(c.slug);
  const exporting = !!bulk && !bulk.finished;
  const epubSlugs = (selectedSeries?.chapters ?? []).filter((c) => selectedChapters.has(c.slug) && hasEpub(c)).map((c) => c.slug);
  const allSelected = !!selectedSeries?.chapters.length && selectedChapters.size === selectedSeries.chapters.length;

  const needle = query.trim().toLowerCase();
  const visibleSeries = (library?.series ?? []).filter((s) => s.slug.toLowerCase().includes(needle));

  const footer = exportSummary && (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-body text-14 font-semibold text-txt">{t("selectedN", { count: exportSummary.count })}</span>
        <span className="font-body text-14 text-txt-muted">
          {exportSummary.totalIncluded < exportSummary.totalPages
            ? t("includedOfN", { included: exportSummary.totalIncluded, total: exportSummary.totalPages })
            : t("pagesN", { n: exportSummary.totalIncluded })}
        </span>
        {exporting && (
          <span className="flex items-center gap-3 font-body text-14 text-txt-muted">
            <AvProgressBar className="w-28" value={bulk.done} max={bulk.total} />
            {t("exportingN", { done: bulk.done, total: bulk.total })}
          </span>
        )}
        {bulk?.finished && (
          <>
            <StatusTag tone="ok" icon="check">{t("okN", { n: bulk.done - bulk.errors.length })}</StatusTag>
            {bulk.errors.length > 0 && (
              <StatusTag tone="bad" icon="alert" title={bulk.errors.join(", ")}>{t("errN", { n: bulk.errors.length })}</StatusTag>
            )}
          </>
        )}
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2 max-md:ml-0">
        <Checkbox checked={includeCover} onChange={setIncludeCover} label={t("cover")} />
        <Button variant="ghost" voice="quiet" size="sm" aria-expanded={showAdvanced} onClick={() => setShowAdvanced((v) => !v)}>
          {t("advanced")}
        </Button>
        {epubSlugs.length > 0 && (
          <Button onClick={() => handlePatchMetadata(epubSlugs)} loading={patching} disabled={patching || exporting}>
            {patching ? t("updatingMetadata") : t("updateMetadata")}
          </Button>
        )}
        {/* While the metadata panel is open, saving it is the main action. */}
        <Button
          variant={panel?.kind === "metadata" ? "default" : "pri"}
          icon="book"
          onClick={handleBulkExport}
          loading={exporting}
          disabled={exporting}
        >
          {exporting ? t("processing") : allEpubOnly ? t("updateEpub") : t("exportSelected")}
        </Button>
      </div>

      {showAdvanced && (
        <div className="flex basis-full flex-wrap items-center gap-x-4 gap-y-2 border-t border-solid border-line pt-3 font-body text-14 text-txt-muted">
          <span>{t("patternNote")}</span>
          {([["removeFirst", removeFirst, setRemoveFirst], ["removeLast", removeLast, setRemoveLast]] as const).map(([key, value, set]) => (
            <label key={key} className="flex items-center gap-2">
              {t(key)}
              <Input
                size="sm" type="number" min={0} value={value} disabled={exporting}
                onChange={(e) => set(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-16 text-center"
              />
            </label>
          ))}
        </div>
      )}
    </>
  );

  /** Pages of a chapter, counting the ones left out by hand. */
  const pagesOf = (slug: string, imageCount: number) => {
    const total = chapterPagesMap[slug]?.length || imageCount;
    const out = chapterPagesMap[slug] ? (pageSelections[slug]?.length ?? 0) : 0;
    return out > 0 ? t("pagesKept", { included: total - out, total }) : total;
  };

  const formatsOf = (c: { slug: string; hasCbz: boolean; hasEpub: boolean }) => {
    const formats = [c.hasCbz && t("cbz"), hasEpub(c) && t("epub")].filter(Boolean);
    return hasEpub(c)
      ? <StatusTag icon="check">{formats.join(" + ")}</StatusTag>
      : <span className="text-13 font-normal text-txt-dim">{formats.join(" + ")}</span>;
  };

  return (
    <AvFrame
      flush
      title={t("title")}
      meta={
        <>
          {library && (
            <>
              <span>{t("seriesN", { count: library.totalSeries })}</span>
              <span>{t("chaptersN", { count: library.totalChapters })}</span>
              <span>{t("pagesN", { n: library.series.reduce((n, s) => n + s.totalImages, 0) })}</span>
            </>
          )}
          {errorRefreshing && <StatusTag tone="bad" icon="alert">{t("refreshError")}</StatusTag>}
        </>
      }
      actions={
        <AvAction name="refresh" aria-label={t("refresh")} disabled={refreshingLibrary} onClick={() => doRefresh()} />
      }
      footer={footer}
      side={
        seriesSlug && selectedSeries && (
          panel?.kind === "pages" ? (
            <AvSidePanel
              key={panel.chapter}
              open
              onClose={() => setPanel(null)}
              title={t("pagesOfChapter", { name: panel.chapter })}
              description={t("pagesLead")}
            >
              <PagePicker
                seriesSlug={seriesSlug}
                chapterSlug={panel.chapter}
                isLoading={loadingChapters.has(panel.chapter)}
                hasError={errorChapters.has(panel.chapter)}
              />
            </AvSidePanel>
          ) : (
            <AvSidePanel
              key={seriesSlug}
              open={panel?.kind === "metadata"}
              onClose={() => setPanel(null)}
              title={t("metadata")}
              description={seriesSlug}
            >
              <MangaMetadataForm seriesSlug={seriesSlug} onClose={() => setPanel(null)} />
            </AvSidePanel>
          )
        )
      }
    >
      <MgPanes
        listLabel={t("title")}
        detailOpen={!!seriesSlug}
        list={
          <>
            <div className="shrink-0 border-b border-solid border-line px-4 py-3.5">
              <SearchInput value={query} onChange={setQuery} placeholder={t("filterSeries")} />
            </div>
            <div className="bm-scroll min-h-0 flex-1 overflow-y-auto">
              {loadingLibrary ? (
                <LoadingState size="panel" />
              ) : !library?.series.length ? (
                <Empty size="panel" icon="book" title={t("noSeries")} />
              ) : visibleSeries.length === 0 ? (
                <Empty size="panel" icon="search" title={t("noMatches")} />
              ) : (
                visibleSeries.map((series) => {
                  const status = follow[series.slug]?.status;
                  return (
                    <PackListItem
                      key={series.slug}
                      selected={series.slug === seriesSlug}
                      onClick={() => { if (series.slug !== seriesSlug) openSeries(series.slug); }}
                      media={<MgCover />}
                      name={series.slug}
                      meta={t("chaptersN", { count: series.chapters.length })}
                      trailing={status && <AvStateIcon icon={FOLLOW_ICON[status]} label={tConfig(`status_${status}`)} />}
                    />
                  );
                })
              )}
            </div>
          </>
        }
      >
        {seriesSlug && (
          <Button size="sm" variant="ghost" voice="quiet" icon="arrowLeft" className="-ml-3 mb-1 hidden max-[1360px]:inline-flex" onClick={goToLibrary}>
            {t("backToLibrary")}
          </Button>
        )}
        {!seriesSlug ? (
          <Empty size="panel" icon="book" title={t("pickSeries")} />
        ) : loadingLibrary ? (
          <LoadingState size="panel" />
        ) : !selectedSeries ? (
          <Empty size="panel" icon="book" title={t("notFound")} description={seriesSlug} />
        ) : (
          <>
            <MgSeriesHead
              title={selectedSeries.slug}
              meta={
                <>
                  {seriesMetadata[seriesSlug]?.author && <span>{seriesMetadata[seriesSlug].author}</span>}
                  <span>{t("chaptersN", { count: selectedSeries.chapters.length })}</span>
                  <span>{t("pagesN", { n: selectedSeries.totalImages })}</span>
                  {patching && <span>{t("applying")}</span>}
                  {patchResult && !patching && (
                    <span role="status">{t("epubUpdatedN", { updated: patchResult.updated, total: patchResult.total })}</span>
                  )}
                </>
              }
              actions={
                <>
                  <AvAction name="edit" aria-label={t("metadata")} onClick={() => setPanel({ kind: "metadata" })} />
                  <AvMoreMenu
                    items={[
                      { label: t("applyAllEpub"), icon: "tag", disabled: patching, onSelect: () => handlePatchMetadata() },
                      { label: t("refreshSeries"), icon: "refresh", disabled: refreshingLibrary, onSelect: () => doRefresh(seriesSlug) },
                    ]}
                  />
                </>
              }
            />
            {selectedSeries.chapters.length === 0 ? (
              <Empty size="panel" icon="book" title={t("noChapters")} />
            ) : (
              <>
                <AvToolbar>
                  <Button size="sm" variant="ghost" voice="quiet" className="-ml-3" onClick={toggleSelectAll}>
                    {allSelected ? t("deselectAll") : t("selectAll")}
                  </Button>
                </AvToolbar>
                <Table
                  dense
                  foldBelow="lg"
                  rowKey={(_, i) => selectedSeries.chapters[i].slug}
                  isCurrent={(_, i) => panel?.kind === "pages" && panel.chapter === selectedSeries.chapters[i].slug}
                  columns={[
                    // Below `lg` this column is the row's title, so the box and the name are one target.
                    { key: "pick", label: t("select"), srOnly: true, width: "3.5rem", fold: "title" },
                    { key: "chapter", label: t("colChapter"), className: "font-semibold", fold: "hide" },
                    { key: "pages", label: t("pages"), numeric: true, width: "8rem", className: "whitespace-nowrap", fold: "meta" },
                    { key: "formats", label: t("colFormats"), width: "11rem", fold: "meta" },
                    { key: "actions", label: t("colActions"), srOnly: true, width: "4rem", align: "right", fold: "value" },
                  ]}
                  rows={selectedSeries.chapters.map((ch) => ({
                    pick: (
                      <Checkbox
                        checked={selectedChapters.has(ch.slug)}
                        disabled={exporting}
                        onChange={() => toggleChapterSelect(ch.slug)}
                        label={<span className="lg:sr-only">{ch.slug}</span>}
                      />
                    ),
                    chapter: ch.slug,
                    pages: pagesOf(ch.slug, ch.imageCount),
                    formats: formatsOf(ch),
                    actions: (
                      <AvRowActions>
                        <AvAction name="image" aria-label={t("choosePages", { name: ch.slug })} onClick={() => openPages(ch.slug)} />
                      </AvRowActions>
                    ),
                  }))}
                />
              </>
            )}
          </>
        )}
      </MgPanes>
    </AvFrame>
  );
}

export default function MangaLibrary() {
  return (
    <Suspense>
      <MangaLibraryInner />
    </Suspense>
  );
}
