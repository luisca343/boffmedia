"use client";

import { useEffect, useRef, useState } from "react";

import { getCatalog } from "./client";
import type {
  CatalogCategory,
  CatalogFileFilters,
  CatalogLoader,
  CatalogProjectType,
  CatalogSort,
  ModFile,
  ModPlatform,
  ModProject,
  ModSearchHit,
} from "./types";

// The data half of the mod browser: search, paging, categories and a project's
// files. Pulled out of `ModBrowser` so a host that lays results out differently
// (the desktop's rows + side panel) drives the SAME queries instead of keeping a
// second copy that drifts. `ModBrowser` itself calls these hooks and renders
// exactly what it rendered before.

// 50, not 20: at ~260px per card a wide window fits three or four per row, so
// twenty results left the grid visibly half-empty and made the first scroll a
// click. Modrinth's own ceiling is 100, but that is 100 icon fetches on a cold
// cache for results most players never scroll to.
export const CATALOG_PAGE_SIZE = 50;

export function useCatalogSearch({
  platform,
  gameVersion,
  loader,
  connectorEnabled,
  initialType,
  initialSort,
}: {
  platform: ModPlatform;
  gameVersion: string;
  loader?: CatalogLoader;
  /** The host's Connector switch; applied only where it can mean something. */
  connectorEnabled: boolean;
  initialType: CatalogProjectType;
  initialSort: CatalogSort;
}) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [projectType, setProjectType] =
    useState<CatalogProjectType>(initialType);
  const [sort, setSort] = useState<CatalogSort>(initialSort);
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [hits, setHits] = useState<ModSearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);

  const searchSeq = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  // Connector widens a MOD search and nothing else: it hosts Fabric mods, and a
  // resource pack or shader has no loader to widen in the first place. Scoped to
  // Modrinth because that is the only search with an OR-able loader facet.
  const connectorOn =
    connectorEnabled && platform === "modrinth" && projectType === "mod";

  // Any filter change restarts paging: appending page 2 of the new filters to
  // page 1 of the old ones is how a picker shows mods that do not match.
  useEffect(() => {
    setPage(0);
    setHits([]);
  }, [
    debounced,
    platform,
    projectType,
    sort,
    category,
    gameVersion,
    loader,
    connectorOn,
  ]);

  useEffect(() => {
    setCategory("");
    let live = true;
    void getCatalog()
      .categories(platform, projectType)
      .then((res) => {
        if (live) setCategories(res);
      })
      .catch(() => {
        if (live) setCategories([]);
      });
    return () => {
      live = false;
    };
  }, [platform, projectType]);

  // A modpack DEFINES its Minecraft version rather than targeting one, so it
  // is the one type that can be browsed before a version is chosen. Everything
  // else filters by it, and searching without it returns mods that will not
  // load.
  const needsGameVersion = projectType !== "modpack";

  useEffect(() => {
    if (needsGameVersion && !gameVersion) {
      setHits([]);
      setTotal(0);
      return;
    }
    const seq = ++searchSeq.current;
    setLoading(true);
    void getCatalog()
      .search({
        platform,
        query: debounced || undefined,
        gameVersion: gameVersion || undefined,
        // Resource packs and shaders have no loader, and sending one filters
        // every result away.
        loader: projectType === "mod" ? loader : undefined,
        includeFabricViaConnector: connectorOn,
        sort,
        category: category || undefined,
        projectType,
        page,
        pageSize: CATALOG_PAGE_SIZE,
      })
      .catch(() => ({ hits: [], total: 0 }))
      .then((data) => {
        if (seq !== searchSeq.current) return;
        setHits((current) =>
          page === 0 ? data.hits : [...current, ...data.hits],
        );
        setTotal(data.total);
        setLoading(false);
      });
  }, [
    platform,
    debounced,
    gameVersion,
    loader,
    sort,
    category,
    projectType,
    page,
    needsGameVersion,
    connectorOn,
  ]);

  const canLoadMore = hits.length > 0 && hits.length < total && !loading;

  return {
    query,
    setQuery,
    projectType,
    setProjectType,
    sort,
    setSort,
    category,
    setCategory,
    categories,
    hits,
    total,
    loading,
    connectorOn,
    needsGameVersion,
    canLoadMore,
    loadMore: () => setPage((p) => p + 1),
  };
}

/** Infinite scroll. The sentinel sits after the last result INSIDE the element
 *  that actually scrolls (the page itself never grows), so that element has to
 *  be the observer root — against the viewport the sentinel would never
 *  intersect and the list would simply stop at page 1.
 *
 *  `canLoadMore` is in the dependency list rather than read inside the
 *  callback: it is what goes false the moment a page starts loading, and
 *  re-running the effect is what disconnects the observer for the duration.
 *  Without that, one flick of the wheel queues three pages at once. */
export function useLoadMoreSentinel<
  Root extends HTMLElement,
  Sentinel extends HTMLElement,
>(canLoadMore: boolean, loadMore: () => void) {
  const rootRef = useRef<Root | null>(null);
  const sentinelRef = useRef<Sentinel | null>(null);
  const loadRef = useRef(loadMore);
  loadRef.current = loadMore;

  useEffect(() => {
    const root = rootRef.current;
    const target = sentinelRef.current;
    if (!root || !target || !canLoadMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadRef.current();
      },
      // A page ahead of the fold, so the next batch is usually already there
      // by the time the player reaches the bottom.
      { root, rootMargin: "600px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [canLoadMore]);

  return { rootRef, sentinelRef };
}

/** A project's detail record and its files, newest first. `gameVersion` and
 *  `loader` narrow the files to the pack's pair; `showAll` drops both. An empty
 *  `gameVersion` is "no target version" (a modpack browse), not a version to
 *  match — sending it would filter every file away. */
export function useProjectFiles(
  hit: Pick<ModSearchHit, "platform" | "projectId">,
  gameVersion: string,
  loader: CatalogLoader | undefined,
  showAll: boolean,
  pageSize = 50,
) {
  const [project, setProject] = useState<ModProject | null>(null);
  const [files, setFiles] = useState<ModFile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setProject(null);
    setFiles([]);
    const catalog = getCatalog();
    const filters: CatalogFileFilters = {
      gameVersion: showAll ? undefined : gameVersion || undefined,
      loader: showAll ? undefined : loader,
      pageSize,
    };

    void Promise.all([
      catalog.project(hit.platform, hit.projectId).catch(() => null),
      catalog
        .files(hit.platform, hit.projectId, filters)
        .catch(() => [] as ModFile[]),
    ]).then(([detail, fileList]) => {
      if (!live) return;
      setProject(detail);
      setFiles(fileList);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [hit.platform, hit.projectId, gameVersion, loader, showAll, pageSize]);

  return { project, files, loading };
}
