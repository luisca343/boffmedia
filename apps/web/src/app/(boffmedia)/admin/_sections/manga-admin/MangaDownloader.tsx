"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import {
  Button, Checkbox, Empty, Input, LoadingState, PackListItem, SearchInput, StatusTag, Table,
} from "@boffmedia/ui";
import {
  ScrapeService,
  type BrowserConfig,
  type MangaSearchResult,
  type MangaChapter,
  type MangaDownloadSseEvent,
  type LocalMangaLibrary,
} from "@/services/api/boffmedia/scrapeService";
import { useMangaStore } from "@/stores/useMangaStore";
import { AvFrame, AvSidePanel, AvToolbar } from "../../_components/ui/av-frame";
import { AvAction, AvAlert, AvMoreMenu, AvProgressBar, AvStateIcon } from "../../_components/ui/av-kit";
import { MgCover, MgPanes, MgSeriesHead } from "./ui/mg-kit";
import MangaMetadataForm from "./MangaMetadataForm";

const SCRAPER_SOURCES = [
  { name: "NovelCool", host: "novelcool.com", active: true },
  { name: "PkProject", host: "pkproject.net", active: true },
] as const;

/** Which source a result came from; its host when the list above lacks it. */
function sourceOf(url: string): string {
  return SCRAPER_SOURCES.find((s) => url.includes(s.host))?.name ?? url.replace(/^https?:\/\//, "").split("/")[0];
}

/** The search box also takes the address of a series. */
const isAddress = (text: string) => /^(https?:\/\/|[\w-]+(\.[\w-]+)+\/)\S+$/i.test(text.trim());

/** The name the API gives a series or a chapter on disk. */
const diskName = (text: string) => text.replace(/[\\/:*?"<>|]/g, "").trim();
const chapterKey = (ch: MangaChapter) => (ch.number != null ? String(ch.number) : diskName(ch.title));

const NO_SPINNER = "w-[4.5rem] text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none";

/* ---- tunnel ---------------------------------------------------------------- */

function useBrowserTunnel() {
  const [browserConfig, setBrowserConfig] = useState<BrowserConfig | null>(null);
  const [tunnelToggling, setTunnelToggling] = useState(false);

  useEffect(() => {
    ScrapeService.getBrowserConfig().then((res) => {
      if (res.success && res.data) setBrowserConfig(res.data);
    });
  }, []);

  const handleTunnelToggle = async () => {
    if (!browserConfig || tunnelToggling) return;
    setTunnelToggling(true);
    try {
      const res = await ScrapeService.setBrowserTunnel(!browserConfig.tunnelEnabled);
      if (res.success && res.data) setBrowserConfig(res.data);
    } finally {
      setTunnelToggling(false);
    }
  };

  return { browserConfig, tunnelToggling, handleTunnelToggle };
}

/* ---- chapter table --------------------------------------------------------- */

type ChapterState =
  | { kind: "none" | "waiting" | "running" | "downloaded" }
  | { kind: "done" | "failed"; images: number };

function ChapterStatus({ state, onRetry }: { state: ChapterState; onRetry?: () => void }) {
  const t = useTranslations("admin.manga.downloader");
  if (state.kind === "failed") {
    return (
      <span className="inline-flex items-center gap-2 max-lg:flex-col max-lg:items-end max-lg:gap-0">
        <StatusTag tone="bad" icon="alert">
          {state.images > 0 ? t("failedImagesN", { n: state.images }) : t("failedChapter")}
        </StatusTag>
        {onRetry && <Button size="sm" variant="ghost" voice="quiet" onClick={onRetry}>{t("retry")}</Button>}
      </span>
    );
  }
  if (state.kind === "running") return <StatusTag tone="accent" icon="download">{t("stateRunning")}</StatusTag>;
  if (state.kind === "done") return <StatusTag tone="ok" icon="check">{t("stateDone", { n: state.images })}</StatusTag>;
  const label = { none: "stateNone", waiting: "stateWaiting", downloaded: "stateDownloaded" } as const;
  return <span className="font-body text-14 font-normal text-txt-dim">{t(label[state.kind])}</span>;
}

function ChapterSelector({ chapters, selected, isLocked, stateOf, onToggle, onToggleAll, onSelectRange, onRetry, skipDownloaded, onSkipDownloaded }: {
  chapters: MangaChapter[];
  selected: Set<number>;
  /** Already on disk and going to be skipped: nothing to choose. */
  isLocked: (idx: number) => boolean;
  stateOf: (idx: number) => ChapterState;
  onToggle: (idx: number) => void;
  onToggleAll: () => void;
  onSelectRange: (from: number, to: number) => void;
  /** Left out while a download runs: they go one at a time. */
  onRetry?: (idx: number) => void;
  skipDownloaded: boolean;
  onSkipDownloaded: (skip: boolean) => void;
}) {
  const t = useTranslations("admin.manga.downloader");
  const freeCount = chapters.filter((_, i) => !isLocked(i)).length;
  const allSelected = freeCount > 0 && selected.size === freeCount;
  const [search, setSearch] = useState("");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const filtered = chapters.map((ch, i) => ({ ch, i }))
    .filter(({ ch }) => !search || ch.title.toLowerCase().includes(search.toLowerCase()));

  const applyRange = () => {
    const from = Math.max(1, parseInt(rangeFrom) || 1);
    const to = Math.min(chapters.length, parseInt(rangeTo) || chapters.length);
    if (from <= to) onSelectRange(from - 1, to - 1);
  };

  return (
    <>
      <AvToolbar>
        <SearchInput value={search} onChange={setSearch} placeholder={t("filterChapters")} size="sm" className="w-52 max-md:w-full" />
        <div className="flex items-center gap-2 font-body text-14 text-txt-muted" title={t("rangeHint")}>
          <span>{t("rangeFrom")}</span>
          <Input
            size="sm" aria-label={t("rangeFromLabel")}
            type="number" min={1} max={chapters.length} placeholder="1"
            value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyRange()}
            className={NO_SPINNER}
          />
          <span>{t("rangeTo")}</span>
          <Input
            size="sm" aria-label={t("rangeToLabel")}
            type="number" min={1} max={chapters.length} placeholder={String(chapters.length)}
            value={rangeTo} onChange={(e) => setRangeTo(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyRange()}
            className={NO_SPINNER}
          />
          <Button size="sm" onClick={applyRange}>{t("select")}</Button>
        </div>
        <Button size="sm" variant="ghost" voice="quiet" disabled={freeCount === 0} onClick={onToggleAll}>
          {allSelected ? t("deselect") : t("selectAllN", { n: freeCount })}
        </Button>
        <Checkbox className="ml-auto max-md:ml-0" checked={skipDownloaded} onChange={onSkipDownloaded} label={t("skipDownloaded")} />
      </AvToolbar>

      {filtered.length === 0 ? (
        <Empty size="panel" icon="search" title={t("noResults")} />
      ) : (
        <Table
          dense
          foldBelow="lg"
          rowKey={(_, n) => filtered[n].i}
          columns={[
            // Below `lg` this column is the row's title, so the box and the name are one target.
            { key: "pick", label: t("select"), srOnly: true, width: "3.5rem", fold: "title" },
            { key: "number", label: t("colNumber"), width: "6.5rem", className: "font-semibold", fold: "hide" },
            { key: "title", label: t("colTitle"), fold: "hide" },
            { key: "state", label: t("colState"), width: "17rem", fold: "value" },
          ]}
          rows={filtered.map(({ ch, i }) => ({
            pick: isLocked(i) ? (
              <span className="inline-flex items-baseline gap-[0.6875rem]">
                <AvStateIcon icon="check" tone="ok" size={20} className="self-center" label={t("stateDownloaded")} />
                <span className="text-14 font-medium lg:hidden">{ch.title}</span>
              </span>
            ) : (
              <Checkbox checked={selected.has(i)} onChange={() => onToggle(i)} label={<span className="lg:sr-only">{ch.title}</span>} />
            ),
            number: ch.number ?? "—",
            title: ch.title,
            state: <ChapterStatus state={stateOf(i)} onRetry={onRetry && (() => onRetry(i))} />,
          }))}
        />
      )}
    </>
  );
}

interface ProgressState {
  novelTitle: string;
  total: number;
  completed: number;
  chapters: Array<{ chapter: string; downloaded: number; skipped: number; failed: number }>;
  done: boolean;
  totalDownloaded: number;
  totalFailed: number;
}

/* ---- main ------------------------------------------------------------------ */

export default function MangaDownloader() {
  const t = useTranslations("admin.manga.downloader");
  const setSeriesMetadata = useMangaStore((s) => s.setSeriesMetadata);
  const seriesMetadata = useMangaStore((s) => s.seriesMetadata);

  const [library, setLibrary] = useState<LocalMangaLibrary | null>(null);

  const [query, setQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<MangaSearchResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedNovel, setSelectedNovel] = useState<MangaSearchResult | null>(null);
  const [chapters, setChapters] = useState<MangaChapter[] | null>(null);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chaptersError, setChaptersError] = useState<string | null>(null);

  const [pickedChapters, setSelectedChapters] = useState<Set<number>>(new Set());
  const [metadataOpen, setMetadataOpen] = useState(false);

  const [directUrlLoading, setDirectUrlLoading] = useState(false);
  const [directUrlError, setDirectUrlError] = useState<string | null>(null);

  const [skipDownloaded, setSkipDownloaded] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  /** What the last download was asked for. It outlives a change of series, so its
   *  progress goes back to the right rows when you return. */
  const [run, setRun] = useState<{ url: string; queue: number[] } | null>(null);
  const { browserConfig, tunnelToggling, handleTunnelToggle } = useBrowserTunnel();

  const downloaded = useMemo(() => {
    const series = selectedNovel && library?.series.find((s) => s.slug === diskName(selectedNovel.title));
    return new Map((series ? series.chapters : []).map((c) => [c.slug, c]));
  }, [library, selectedNovel]);

  // The API only skips a chapter that has its CBZ; one that is EPUB alone can be fetched again.
  const isLocked = useCallback(
    (i: number) => skipDownloaded && !!chapters?.[i] && !!downloaded.get(chapterKey(chapters[i]))?.hasCbz,
    [skipDownloaded, chapters, downloaded],
  );
  const selectedChapters = useMemo(
    () => new Set([...pickedChapters].filter((i) => !isLocked(i))),
    [pickedChapters, isLocked],
  );

  const loadLibrary = useCallback(async () => {
    const res = await ScrapeService.getLocalMangaLibrary();
    if (res.success && res.data) setLibrary(res.data);
  }, []);

  useEffect(() => { loadLibrary(); }, [loadLibrary]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearchLoading(true);
    setSearchError(null);
    setSearchResults(null);
    setSelectedNovel(null);
    setChapters(null);
    setSelectedChapters(new Set());
    setMetadataOpen(false);
    setDirectUrlError(null);
    if (!downloading) setProgress(null);
    try {
      const res = await ScrapeService.searchManga(query.trim());
      if (res.success && res.data) setSearchResults(res.data);
      else setSearchError(res.error ?? t("searchErr"));
    } catch {
      setSearchError(t("connErr"));
    } finally {
      setSearchLoading(false);
    }
  };

  const handleDirectUrl = async () => {
    const url = query.trim();
    if (!url) return;
    setDirectUrlLoading(true);
    setDirectUrlError(null);
    setSearchError(null);
    try {
      const res = await ScrapeService.getNovelInfo(url);
      if (res.success && res.data) {
        setQuery("");
        setSearchResults(null);
        await handleSelectNovel({ title: res.data.title, url: res.data.url, cover: "" });
      } else {
        setDirectUrlError(res.error ?? t("urlErr"));
      }
    } catch {
      setDirectUrlError(t("connErr"));
    } finally {
      setDirectUrlLoading(false);
    }
  };

  // The list stays on screen, so a second series can be opened before the first answers.
  const openUrl = useRef<string | null>(null);

  const handleSelectNovel = async (novel: MangaSearchResult) => {
    setSelectedNovel(novel);
    if (novel.title && !seriesMetadata[novel.title]?.title) {
      setSeriesMetadata(novel.title, { ...seriesMetadata[novel.title], title: novel.title });
    }
    openUrl.current = novel.url;
    setChapters(null);
    setSelectedChapters(new Set());
    setMetadataOpen(false);
    if (!downloading) {
      setProgress(null);
      setDownloadError(null);
    }
    setChaptersLoading(true);
    setChaptersError(null);
    try {
      const res = await ScrapeService.getMangaChapters(novel.url);
      if (openUrl.current !== novel.url) return;
      if (res.success && res.data) setChapters(res.data);
      else setChaptersError(res.error ?? t("chaptersErr"));
    } catch {
      if (openUrl.current === novel.url) setChaptersError(t("connErr"));
    } finally {
      if (openUrl.current === novel.url) setChaptersLoading(false);
    }
  };

  const clearNovel = () => {
    openUrl.current = null;
    setSelectedNovel(null);
    setMetadataOpen(false);
    setChapters(null);
    setSelectedChapters(new Set());
    if (!downloading) {
      setProgress(null);
      setDownloadError(null);
    }
  };

  const toggleChapter = useCallback((idx: number) => {
    setSelectedChapters((prev) => { const n = new Set(prev); n.has(idx) ? n.delete(idx) : n.add(idx); return n; });
  }, []);

  const toggleAll = useCallback(() => {
    if (!chapters) return;
    const free = chapters.map((_, i) => i).filter((i) => !isLocked(i));
    setSelectedChapters((prev) => free.every((i) => prev.has(i)) ? new Set() : new Set(free));
  }, [chapters, isLocked]);

  const selectRange = useCallback((from: number, to: number) => {
    setSelectedChapters((prev) => {
      const next = new Set(prev);
      for (let i = from; i <= to; i++) next.add(i);
      return next;
    });
  }, []);

  const handleDownload = async (picked: Iterable<number>, skip: boolean) => {
    const sortedIndices = [...picked].sort((a, b) => a - b);
    if (!selectedNovel || !chapters || sortedIndices.length === 0) return;
    setRun({ url: selectedNovel.url, queue: sortedIndices });
    setDownloading(true);
    setDownloadError(null);
    setProgress(null);

    const ranges: [number, number][] = [];
    let start = sortedIndices[0], end = sortedIndices[0];
    for (let i = 1; i < sortedIndices.length; i++) {
      if (sortedIndices[i] === end + 1) { end = sortedIndices[i]; }
      else { ranges.push([start + 1, end + 1]); start = sortedIndices[i]; end = sortedIndices[i]; }
    }
    ranges.push([start + 1, end + 1]);

    try {
      for (const [from, to] of ranges) {
        await ScrapeService.streamDownloadMangaNovel(
          { url: selectedNovel.url, from, to, skipDownloaded: skip },
          (event: MangaDownloadSseEvent) => {
            if (event.type === "start") {
              setProgress((prev) => ({
                novelTitle: event.novelTitle,
                total: (prev?.total ?? 0) + event.total,
                completed: prev?.completed ?? 0,
                chapters: prev?.chapters ?? [],
                done: false,
                totalDownloaded: prev?.totalDownloaded ?? 0,
                totalFailed: prev?.totalFailed ?? 0,
              }));
            } else if (event.type === "chapter") {
              setProgress((prev) => prev ? {
                ...prev,
                completed: prev.completed + 1,
                chapters: [...prev.chapters, { chapter: event.chapter, downloaded: event.downloaded, skipped: event.skipped, failed: event.failed }],
                totalDownloaded: prev.totalDownloaded + event.downloaded,
                totalFailed: prev.totalFailed + event.failed,
              } : prev);
            } else if (event.type === "done") {
              setProgress((prev) => prev ? { ...prev, done: true } : prev);
            }
          },
        );
      }
      if (openUrl.current === selectedNovel.url) {
        setSelectedChapters((prev) => new Set([...prev].filter((i) => !sortedIndices.includes(i))));
      }
      await loadLibrary();
    } catch (err) {
      setDownloadError(t("downloadErr", { msg: err instanceof Error ? err.message : String(err) }));
    } finally {
      setDownloading(false);
    }
  };

  const selectedCount = selectedChapters.size;
  const address = isAddress(query);
  const searching = searchLoading || directUrlLoading;
  const runSearch = () => {
    if (searching || !query.trim()) return;
    if (address) handleDirectUrl();
    else handleSearch();
  };

  const stateOf = (i: number): ChapterState => {
    const ch = chapters![i];
    if (run && run.url === selectedNovel?.url && run.queue.includes(i)) {
      const result = progress?.chapters.find((c) => c.chapter === chapterKey(ch));
      if (result) {
        // Neither fetched nor skipped: the source gave no pages at all.
        if (result.failed > 0 || (result.downloaded === 0 && result.skipped === 0)) return { kind: "failed", images: result.failed };
        return result.downloaded > 0 ? { kind: "done", images: result.downloaded } : { kind: "downloaded" };
      }
      if (downloading) return { kind: progress && run.queue[progress.completed] === i ? "running" : "waiting" };
    }
    return { kind: downloaded.has(chapterKey(ch)) ? "downloaded" : "none" };
  };

  const activeSources = SCRAPER_SOURCES.filter((s) => s.active);
  const total = Math.max(run?.queue.length ?? 0, progress?.total ?? 0);

  const footer = downloading ? (
    <>
      <div className="min-w-0 flex-[1_1_16rem]">
        <p className="truncate font-body text-14 font-semibold text-txt">
          {t("downloadingN", { completed: progress?.completed ?? 0, total })}
          {progress && <span className="ml-3 font-normal text-txt-muted">{progress.novelTitle}</span>}
        </p>
        <p className="mt-0.5 font-body text-13 text-txt-muted">{t("downloadingNote")}</p>
      </div>
      <AvProgressBar className="w-52 max-md:w-full" value={progress?.completed ?? 0} max={total} />
    </>
  ) : selectedCount > 0 ? (
    <>
      <span className="font-body text-14 font-semibold text-txt">{t("selectedN", { count: selectedCount })}</span>
      <span className="font-body text-14 text-txt-muted">{t("estMin", { n: Math.ceil(selectedCount * 1.5) })}</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button onClick={() => setSelectedChapters(new Set())}>{t("deselect")}</Button>
        {/* While the metadata panel is open, saving it is the main action. */}
        <Button variant={metadataOpen ? "default" : "pri"} icon="download" onClick={() => handleDownload(selectedChapters, skipDownloaded)}>
          {t("downloadSelection")}
        </Button>
      </div>
    </>
  ) : progress?.done ? (
    <>
      <span className="font-body text-14 font-semibold text-txt">{t("downloadComplete")}</span>
      <span className="font-body text-14 text-txt-muted">{t("imagesDlN", { n: progress.totalDownloaded })}</span>
      {progress.totalFailed > 0 && <StatusTag tone="bad" icon="alert">{t("failedN", { n: progress.totalFailed })}</StatusTag>}
    </>
  ) : undefined;

  const resultsList = searchResults && searchResults.length > 0 && (
    <div className="bm-scroll min-h-0 flex-1 overflow-y-auto">
      {searchResults.map((r) => (
        <PackListItem
          key={r.url}
          selected={r.url === selectedNovel?.url}
          onClick={() => { if (r.url !== selectedNovel?.url || chaptersError) handleSelectNovel(r); }}
          media={<MgCover src={r.cover} />}
          name={r.title || r.url}
          meta={sourceOf(r.url)}
          trailing={
            library?.series.some((s) => s.slug === diskName(r.title)) && (
              <AvStateIcon icon="library" tone="ok" label={t("inLibrary")} />
            )
          }
        />
      ))}
    </div>
  );

  return (
    <AvFrame
      flush
      title={t("title")}
      meta={
        <>
          {browserConfig && (
            browserConfig.tunnelEnabled
              ? browserConfig.tunnelAvailable
                ? <StatusTag tone="ok" icon="wifi">{t("tunnelOn")}</StatusTag>
                : <StatusTag tone="warn" icon="wifiOff">{t("tunnelMissing")}</StatusTag>
              : <span>{t("tunnelOff")}</span>
          )}
          <span title={activeSources.map((s) => s.name).join(", ")}>{t("sourcesN", { n: activeSources.length })}</span>
          {downloading && <span>{t("runningN", { n: 1 })}</span>}
        </>
      }
      actions={
        browserConfig && (
          <AvMoreMenu
            items={[{
              label: browserConfig.tunnelEnabled ? t("tunnelDisable") : t("tunnelEnable"),
              icon: browserConfig.tunnelEnabled ? "wifiOff" : "wifi",
              disabled: tunnelToggling,
              onSelect: handleTunnelToggle,
            }]}
          />
        )
      }
      tabs={
        // One column: the open series has the screen, and going back brings the search.
        <div className={selectedNovel ? "flex gap-2 pb-4 max-[1360px]:hidden" : "flex gap-2 pb-4"}>
          <SearchInput
            value={query}
            onChange={setQuery}
            onSubmit={runSearch}
            placeholder={t("searchPlaceholder")}
            className="min-w-0 max-w-2xl flex-1"
          />
          <Button onClick={runSearch} loading={searching} disabled={searching || !query.trim()}>
            {address ? t("load") : t("searchBtn")}
          </Button>
        </div>
      }
      footer={footer}
      side={
        selectedNovel && (
          <AvSidePanel
            key={selectedNovel.url}
            open={metadataOpen}
            onClose={() => setMetadataOpen(false)}
            title={t("metadata")}
            description={selectedNovel.title}
          >
            <MangaMetadataForm seriesSlug={selectedNovel.title} onClose={() => setMetadataOpen(false)} />
          </AvSidePanel>
        )
      }
    >
      <MgPanes list={resultsList || undefined} listLabel={t("results")} detailOpen={!!selectedNovel}>
        {(searchError || directUrlError) && <AvAlert tone="bad" className="mb-4">{searchError ?? directUrlError}</AvAlert>}

        {selectedNovel ? (
          <>
            <Button
              size="sm" variant="ghost" voice="quiet" icon="arrowLeft"
              className={resultsList ? "-ml-3 mb-1 hidden max-[1360px]:inline-flex" : "-ml-3 mb-1"}
              onClick={clearNovel}
            >
              {resultsList ? t("results") : t("backToSearch")}
            </Button>
            <MgSeriesHead
              title={selectedNovel.title}
              meta={chapters && (
                <>
                  <span>{t("chaptersN", { n: chapters.length })}</span>
                  {downloaded.size > 0 && <span>{t("downloadedN", { n: downloaded.size })}</span>}
                </>
              )}
              actions={<AvAction name="edit" aria-label={t("metadata")} onClick={() => setMetadataOpen(true)} />}
            />
            {chaptersLoading && <LoadingState size="panel" />}
            {chaptersError && <AvAlert tone="bad">{chaptersError}</AvAlert>}
            {downloadError && <AvAlert tone="bad" className="mb-4">{downloadError}</AvAlert>}
            {chapters && (
              <ChapterSelector
                key={selectedNovel.url}
                chapters={chapters}
                selected={selectedChapters}
                isLocked={isLocked}
                stateOf={stateOf}
                onToggle={toggleChapter}
                onToggleAll={toggleAll}
                onSelectRange={selectRange}
                // The CBZ of a half-failed chapter exists, so a retry must not skip it.
                onRetry={downloading ? undefined : (i) => handleDownload([i], false)}
                skipDownloaded={skipDownloaded}
                onSkipDownloaded={setSkipDownloaded}
              />
            )}
          </>
        ) : searching ? (
          <LoadingState size="panel" />
        ) : searchResults?.length === 0 ? (
          <Empty size="panel" icon="search" title={t("noResults")} />
        ) : resultsList ? (
          <Empty size="panel" icon="book" title={t("pickSeries")} />
        ) : (
          !searchError && !directUrlError && (
            <Empty size="panel" icon="search" title={t("startTitle")} description={t("startLead")} />
          )
        )}
      </MgPanes>
    </AvFrame>
  );
}
