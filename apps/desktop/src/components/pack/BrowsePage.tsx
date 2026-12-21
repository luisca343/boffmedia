import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  Button,
  CONNECTOR_PROJECT_ID,
  type CatalogLoader,
  type CatalogProjectType,
  Icon,
  Input,
  type ModFile,
  type ModSearchHit,
  Popover,
  Select,
  Spinner,
  Tabs,
  Toggle,
  bestFile,
  catalogLoaderOf,
  cn,
  connectorCompanions,
  connectorSubstitute,
  connectorSupport,
  defaultFolder,
  effectiveLoader,
  getCatalog,
  isViaConnector,
  toast,
  useCatalogSearch,
  useLoadMoreSentinel,
} from "@boffmedia/ui";

// Registers the Modrinth-backed catalog client the browser reads. Side-effect
// import, from the one component that mounts it.
import "../../services/catalog";
import { getLocale, useT } from "../../i18n";
import {
  localFilePrepare,
  localPackGet,
  onFileDrop,
} from "../../runtime";
import {
  addFiles,
  envFromSides,
  removeFiles,
  replaceFile,
} from "../../services/localPackEdit";
import { ProjectPanel, type DetailText } from "./BrowseDetail";
import { ResultRow, ResultsList, type RowAction, type RowText } from "./BrowseResults";
import {
  BROWSE_TYPES,
  type BrowseType,
  type PackProject,
  type SideFilter,
  baseName,
  countByType,
  filterHits,
  isAddableFile,
  loaderName,
  localFileType,
  packProjectsOf,
  relativeAge,
  undoPaths,
  updateTarget,
} from "./browseModel";

// "Añadir contenido" — the catalog, full page.
//
// A pick is written straight to the manifest and the Content tab shows it on
// return. Results are rows with an inline action, the selected project opens in
// a side panel beside them, and a tray keeps what this visit added (with an
// undo) in reach.
//
// Modrinth only — see catalog.rs for why a desktop client cannot carry a
// CurseForge key.

type PendingEntry = {
  path: string;
  sha512: string;
  fileSize: number;
  source: unknown;
  projectId: string;
  /** UI metadata, never written: stripped by `toManifestFile`. */
  name?: string;
  versionId?: string;
  /** Only when the jar's loader differs from the pack's — a Fabric mod running
   *  on NeoForge through Connector. Goes straight to `PackFile.loader`. */
  loader?: CatalogLoader;
  /** The project's Modrinth sides, so a client-only mod is recorded as such. */
  env?: { client: string; server: string };
};

/** What one add click put into the pack — the unit the undo works on. */
type SessionItem = {
  /** The project the player picked (or `local:<sha>` for a file from disk). */
  projectId: string;
  name: string;
  versionId?: string;
  /** Every path this click added and nothing else — see `undoPaths`. */
  paths: string[];
  /** Projects pulled in alongside it. */
  deps: { projectId: string; versionId?: string }[];
};

/** One project's summary (it carries the Modrinth sides). A failed lookup is
 *  `undefined`, which records the default env rather than blocking the add. */
async function summaryOf(projectId: string): Promise<ModSearchHit | undefined> {
  try {
    return (await getCatalog().projectSummaries("modrinth", [projectId]))[0];
  } catch {
    return undefined;
  }
}

function fileNameOfUrl(url: string): string {
  return url.split("?")[0].split("/").filter(Boolean).pop() || "file.jar";
}

/** The newest compatible file of a project the pack holds, if newer than what
 *  it has — fetched lazily, once, for rows that are in the pack. */
type NewerInfo = { target: ModFile | null; have: string };

export function BrowsePage({
  slug,
  packName,
  minecraft,
  loader,
  onBack,
  onChanged,
}: {
  slug: string;
  packName: string;
  minecraft: string;
  /** The MANIFEST loader id ("fabric-loader"); `catalogLoaderOf` maps it. */
  loader: string | null;
  onBack: () => void;
  onChanged: () => void;
}) {
  const t = useT("browse");
  const locale = getLocale();
  const catalogLoader = catalogLoaderOf(loader ?? "");

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [urlBusy, setUrlBusy] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  // ── What the pack holds ───────────────────────────────────────────────────
  const [files, setFiles] = useState<Array<{ path: string; source?: unknown }>>(
    [],
  );
  const [session, setSession] = useState<SessionItem[]>([]);

  const refreshPack = useCallback(async () => {
    try {
      const manifest = await localPackGet(slug);
      setFiles(
        (manifest?.version?.files ?? []) as Array<{
          path: string;
          source?: unknown;
        }>,
      );
    } catch {
      /* the page works without it; rows just keep their Add button */
    }
  }, [slug]);
  useEffect(() => {
    void refreshPack();
  }, [refreshPack]);

  // The manifest on disk, plus what this visit added. The overlay is not
  // decoration: it keeps a row on «Añadido ahora» even if the re-read lags, and
  // it is what a browser-mode preview (whose saves are no-ops) relies on.
  const inPack = useMemo(() => {
    const map = packProjectsOf(files);
    for (const item of session) {
      if (!item.projectId.startsWith("local:") && !map.has(item.projectId)) {
        map.set(item.projectId, {
          projectId: item.projectId,
          versionId: item.versionId ?? "",
          path: "",
        });
      }
      for (const dep of item.deps) {
        if (!map.has(dep.projectId)) {
          map.set(dep.projectId, {
            projectId: dep.projectId,
            versionId: dep.versionId ?? "",
            path: "",
          });
        }
      }
    }
    return map;
  }, [files, session]);
  const inPackRef = useRef(inPack);
  inPackRef.current = inPack;
  const filesRef = useRef(files);
  filesRef.current = files;
  const sessionIds = useMemo(
    () => new Set(session.map((s) => s.projectId)),
    [session],
  );
  const inPackIds = useMemo(() => new Set(inPack.keys()), [inPack]);
  const counts = useMemo(() => countByType(files), [files]);

  // ── Connector ─────────────────────────────────────────────────────────────
  // `available` is asked of Modrinth (does Connector ship for this Minecraft/
  // loader pair at all?); `choice` is the player's explicit toggle, and null
  // means untouched, in which case the pack already containing Connector is
  // taken as the answer. The switch therefore turns itself on the moment
  // Connector lands in the pack, without overriding a deliberate off.
  const [connectorAvailable, setConnectorAvailable] = useState(false);
  const [connectorChoice, setConnectorChoice] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void connectorSupport(minecraft, catalogLoader).then((support) => {
      if (live) setConnectorAvailable(support.available);
    });
    return () => {
      live = false;
    };
  }, [minecraft, catalogLoader]);

  const connectorEnabled =
    connectorAvailable &&
    (connectorChoice ?? inPack.has(CONNECTOR_PROJECT_ID));

  // ── Search (shared with the web admin's grid) ─────────────────────────────
  const search = useCatalogSearch({
    platform: "modrinth",
    gameVersion: minecraft,
    loader: catalogLoader,
    connectorEnabled,
    initialType: "mod",
    initialSort: "downloads",
  });
  const tab = search.projectType as BrowseType;

  const [side, setSide] = useState<SideFilter>("any");
  const [hideMine, setHideMine] = useState(true);
  const [selected, setSelected] = useState<ModSearchHit | null>(null);

  const { shown, hidden } = useMemo(
    () =>
      filterHits(search.hits, { hideMine, inPack: inPackIds, session: sessionIds, side }),
    [search.hits, hideMine, inPackIds, sessionIds, side],
  );
  const { rootRef, sentinelRef } = useLoadMoreSentinel<
    HTMLDivElement,
    HTMLLIElement
  >(search.canLoadMore, search.loadMore);

  // ── Per-row knowledge, fetched only where it is cheap to be right ─────────
  const [newer, setNewer] = useState<Record<string, NewerInfo>>({});
  const requested = useRef(new Set<string>());
  /** Required dependencies of projects whose detail has been opened. */
  const [needs, setNeeds] = useState<Record<string, string[]>>({});
  const onDepsKnown = useCallback((projectId: string, names: string[]) => {
    setNeeds((prev) =>
      prev[projectId]?.join("|") === names.join("|")
        ? prev
        : { ...prev, [projectId]: names },
    );
  }, []);

  const filesForLoader = useCallback(
    async (
      projectId: string,
    ): Promise<{ files: ModFile[]; entryLoader?: CatalogLoader }> => {
      const native = await getCatalog().files("modrinth", projectId, {
        gameVersion: minecraft,
        loader: catalogLoader,
      });
      if (native.length > 0 || !connectorEnabled) return { files: native };

      const fabric = await getCatalog().files("modrinth", projectId, {
        gameVersion: minecraft,
        loader: "fabric",
      });
      return fabric.length > 0
        ? { files: fabric, entryLoader: "fabric" }
        : { files: native };
    },
    [catalogLoader, connectorEnabled, minecraft],
  );

  /** Files for a project of the current tab: mods follow the loader (and the
   *  Connector fallback); shaders, resource packs and datapacks have none. */
  const filesForType = useCallback(
    async (projectId: string, type: CatalogProjectType) =>
      type === "mod"
        ? filesForLoader(projectId)
        : {
            files: await getCatalog().files("modrinth", projectId, {
              gameVersion: minecraft,
            }),
            entryLoader: undefined as CatalogLoader | undefined,
          },
    [filesForLoader, minecraft],
  );

  // «Hay versión nueva» for rows the pack already has. Sequential on purpose:
  // it only runs for rows that are in the pack (so, with the hide switch on,
  // never), and a burst of parallel lookups is not worth a flicker saved.
  const pendingKey = shown
    .filter(
      (h) =>
        inPack.has(h.projectId) &&
        !sessionIds.has(h.projectId) &&
        inPack.get(h.projectId)!.versionId,
    )
    .map((h) => h.projectId)
    .join(",");
  useEffect(() => {
    if (!pendingKey) return;
    let live = true;
    void (async () => {
      for (const projectId of pendingKey.split(",")) {
        if (!live) return;
        if (requested.current.has(projectId)) continue;
        requested.current.add(projectId);
        const entry = inPackRef.current.get(projectId);
        if (!entry) continue;
        try {
          const { files: list } = await filesForType(projectId, tab);
          const target = updateTarget(list, entry.versionId);
          const have =
            list.find((f) => f.fileId === entry.versionId)?.versionNumber ??
            baseName(entry.path);
          setNewer((prev) => ({ ...prev, [projectId]: { target, have } }));
        } catch {
          /* the row simply keeps «En el pack» */
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [pendingKey, filesForType, tab]);

  // ── Adding ────────────────────────────────────────────────────────────────
  const resolveEntry = useCallback(
    async (
      projectId: string,
      file: ModFile,
      projectType: CatalogProjectType,
      /** Only when it differs from the pack's own loader — see PendingEntry. */
      entryLoader?: CatalogLoader,
    ): Promise<PendingEntry | null> => {
      const resolved = await getCatalog().resolve({
        kind: "modrinth",
        projectId,
        versionId: file.fileId,
      });
      if (!resolved) return null;
      const fileName = resolved.fileName || file.fileName;
      return {
        path: `${defaultFolder(fileName, projectType)}/${fileName}`,
        sha512: resolved.sha512,
        fileSize: resolved.fileSize,
        source: resolved.source,
        projectId,
        versionId: file.fileId,
        loader: entryLoader,
      };
    },
    [],
  );

  /** Best installable file for a project id, resolved into a manifest entry.
   *  Shared by the dependency walk, the Connector substitution and the companion
   *  add, so all three agree on loader fallback. The file comes back too because
   *  the walk needs ITS dependencies for the next frontier. */
  const entryForProject = useCallback(
    async (
      projectId: string,
      /** The project's summary when the caller already has it (the dependency
       *  walk does); otherwise it is looked up once here. */
      summary?: ModSearchHit,
    ): Promise<{ entry: PendingEntry; file: ModFile } | null> => {
      const { files: list, entryLoader } = await filesForLoader(projectId);
      const pick = bestFile(list);
      if (!pick) return null;
      // Always "mod": a required dependency is a loadable jar whatever depends
      // on it — a shader's dependency is Iris, which is a mod, not another
      // shader.
      const entry = await resolveEntry(projectId, pick, "mod", entryLoader);
      if (!entry) return null;
      const known = summary ?? (await summaryOf(projectId));
      if (known) {
        entry.env = envFromSides(known.clientSide, known.serverSide);
        entry.name = known.name;
      }
      return { entry, file: pick };
    },
    [filesForLoader, resolveEntry],
  );

  /** Walks required dependencies breadth-first. Without this a pack installs
   *  and then crashes at launch on a missing library — the single most common
   *  way a hand-built modpack is broken. */
  const collectDependencies = useCallback(
    async (rootFile: ModFile, known: Set<string>) => {
      const found: PendingEntry[] = [];
      const skipped: string[] = [];
      let frontier = rootFile.dependencies.filter(
        (d) => d.relation === "required",
      );
      // Depth cap: dependency graphs are shallow in practice, and a cycle would
      // otherwise resolve forever.
      for (let depth = 0; depth < 4 && frontier.length > 0; depth += 1) {
        // A Fabric mod's dependency on Fabric API must become Forgified Fabric
        // API under Connector. Connector refuses to load Fabric API itself, so
        // following this edge literally is not a degraded pack, it is one that
        // does not boot.
        //
        // The substitution happens BEFORE the `known` check, not after, and that
        // order is the whole point: the companion pass registers the FORGIFIED
        // id, while the raw edge carries the FABRIC one. Filtering on the raw id
        // first let Fabric API through, substituted it to a project already
        // queued, and produced two entries with the same path — which the
        // manifest rejects, so the entire add failed.
        //
        // Both ids are checked: the raw one so an already-present Fabric API is
        // still skipped, the substituted one so the companion is not re-added.
        // `roundSeen` covers the third case the set cannot — two mods in the
        // SAME batch depending on Fabric API, which would otherwise resolve to
        // the same jar twice.
        const roundSeen = new Set<string>();
        const targets: { dep: (typeof frontier)[number]; projectId: string }[] =
          [];
        for (const dep of frontier) {
          const projectId =
            (connectorEnabled
              ? connectorSubstitute(dep.projectId)
              : undefined) ?? dep.projectId;
          if (
            known.has(dep.projectId) ||
            known.has(projectId) ||
            roundSeen.has(projectId)
          ) {
            continue;
          }
          roundSeen.add(projectId);
          targets.push({ dep, projectId });
        }
        frontier = [];
        if (targets.length === 0) break;

        // Names come from the batch lookup on the SUBSTITUTED ids, so the pack
        // lists the forgified jar under its own name rather than "Fabric API".
        const summaries = await getCatalog().projectSummaries(
          "modrinth",
          targets.map((x) => x.projectId),
        );
        const names = new Map<string, ModSearchHit>(
          summaries.map((s) => [s.projectId, s]),
        );

        for (const { dep, projectId: depId } of targets) {
          known.add(dep.projectId);
          known.add(depId);
          const name = names.get(depId)?.name ?? depId;
          setProgress(t("resolvingDep", { name }));

          const resolved = await entryForProject(depId, names.get(depId));
          if (!resolved) {
            skipped.push(name);
            continue;
          }
          resolved.entry.name = name;
          found.push(resolved.entry);
          frontier.push(
            ...resolved.file.dependencies.filter(
              (d) => d.relation === "required",
            ),
          );
        }
      }
      return { found, skipped };
    },
    [connectorEnabled, entryForProject, t],
  );

  /** Remember what a click added, so it can be undone and counted. */
  const record = useCallback(
    (
      root: { projectId: string; name: string; versionId?: string },
      all: PendingEntry[],
      priorProjects: Set<string>,
      priorPaths: Set<string>,
    ) => {
      const paths = undoPaths(all, priorProjects, priorPaths);
      if (paths.length === 0) return;
      const mine = new Set(paths.map((p) => p.toLowerCase()));
      const deps = all
        .filter(
          (e) =>
            e.projectId !== root.projectId &&
            mine.has(e.path.toLowerCase()) &&
            !priorProjects.has(e.projectId),
        )
        .map((e) => ({ projectId: e.projectId, versionId: e.versionId }));
      setSession((prev) => [
        ...prev.filter((s) => s.projectId !== root.projectId),
        { ...root, paths, deps },
      ]);
    },
    [],
  );

  /** Add one project at one file, with the Connector companions and the whole
   *  required-dependency closure, in one manifest write. */
  const addProject = useCallback(
    async (hit: ModSearchHit, file: ModFile, projectType: CatalogProjectType) => {
      const viaConnector = isViaConnector(hit, catalogLoader, connectorEnabled && projectType === "mod");
      setBusyKey(hit.projectId);
      setProgress(t("adding"));
      const priorProjects = new Set(inPackRef.current.keys());
      const priorPaths = new Set(filesRef.current.map((f) => f.path));
      try {
        // The substitution has to cover a DIRECT pick, not just a walked
        // dependency: with Connector on, Fabric API ranks first for almost any
        // query, so the likeliest way to break a pack is for someone to click it.
        const substitute = connectorEnabled
          ? connectorSubstitute(hit.projectId)
          : undefined;
        if (substitute) {
          const swapped = await entryForProject(substitute);
          if (!swapped) {
            toast.error(t("addError", { file: file.fileName }));
            return;
          }
          await addFiles(slug, [swapped.entry]);
          record(
            { projectId: swapped.entry.projectId, name: hit.name, versionId: swapped.entry.versionId },
            [swapped.entry],
            priorProjects,
            priorPaths,
          );
          toast({
            tone: "warn",
            title: t("connectorSubstituted"),
            msg: hit.name,
          });
          await refreshPack();
          onChanged();
          return;
        }

        const entry = await resolveEntry(
          hit.projectId,
          file,
          projectType,
          viaConnector ? "fabric" : undefined,
        );
        if (!entry) {
          toast.error(t("addError", { file: file.fileName }));
          return;
        }
        entry.env = envFromSides(hit.clientSide, hit.serverSide);
        const known = new Set(priorProjects);
        known.add(hit.projectId);

        // Connector and Forgified Fabric API, pulled in the first time a Fabric
        // mod is added. Both, not just Connector: Connector alone boots and then
        // every Fabric mod touching Fabric API crashes on a missing class.
        // Added to `known` first so the dependency walk cannot duplicate them.
        const companions: PendingEntry[] = [];
        if (viaConnector) {
          for (const c of await connectorCompanions(minecraft, catalogLoader)) {
            if (known.has(c.projectId)) continue;
            known.add(c.projectId);
            setProgress(t("resolvingDep", { name: c.file.displayName }));
            const resolved = await entryForProject(c.projectId);
            if (resolved) companions.push(resolved.entry);
          }
        }

        const { found, skipped } = await collectDependencies(file, known);

        // One write for the mod and its whole dependency closure: a save per
        // entry would leave the manifest half-updated if the last one failed.
        const all = [entry, ...companions, ...found];
        await addFiles(slug, all);
        record(
          { projectId: hit.projectId, name: hit.name, versionId: file.fileId },
          all,
          priorProjects,
          priorPaths,
        );

        if (companions.length > 0) {
          toast.success(t("connectorCompanionsAdded"));
        }
        if (skipped.length > 0) {
          toast({
            tone: "warn",
            title: t("incompatibleWarning"),
            msg: skipped.join(", "),
          });
        }
        // No success toast: the row turns into «Añadido ahora» and the tray
        // counts it, dependencies included. A toast here said it a third time
        // and covered the tray's «Volver al pack».
        await refreshPack();
        onChanged();
      } catch (err) {
        toast.error((err as { message?: string })?.message ?? t("addModError"));
      } finally {
        setBusyKey(null);
        setProgress(null);
      }
    },
    [
      catalogLoader,
      collectDependencies,
      connectorEnabled,
      entryForProject,
      minecraft,
      onChanged,
      record,
      refreshPack,
      resolveEntry,
      slug,
      t,
    ],
  );

  /** «+ Añadir»: the newest compatible STABLE file (the newest compatible one
   *  when no stable exists), plus its required dependencies. */
  const quickAdd = useCallback(
    async (hit: ModSearchHit) => {
      if (busyKey) return;
      setBusyKey(hit.projectId);
      setProgress(t("adding"));
      try {
        const { files: list } = await filesForType(hit.projectId, tab);
        const pick = bestFile(list);
        if (!pick) {
          toast.error(t("addError", { file: hit.name }));
          return;
        }
        await addProject(hit, pick, tab);
      } catch (err) {
        toast.error((err as { message?: string })?.message ?? t("addModError"));
      } finally {
        setBusyKey(null);
        setProgress(null);
      }
    },
    [addProject, busyKey, filesForType, t, tab],
  );

  /** Point the pack's entry for this project at a different file. This is the
   *  Content tab's update (`replaceFile`, matched on the OLD path and guarded by
   *  the version the pack holds) — resolved here because that code is a closure
   *  over the tab's rows. */
  const swapTo = useCallback(
    async (hit: ModSearchHit, file: ModFile) => {
      if (busyKey) return;
      const entry = inPackRef.current.get(hit.projectId);
      setBusyKey(hit.projectId);
      try {
        if (!entry || !entry.path) throw new Error(t("updateError", { name: hit.name }));
        const resolved = await getCatalog().resolve({
          kind: "modrinth",
          projectId: hit.projectId,
          versionId: file.fileId,
        });
        if (!resolved) throw new Error(t("updateError", { name: hit.name }));
        const folder = entry.path.slice(0, entry.path.lastIndexOf("/") + 1);
        await replaceFile(
          slug,
          entry.path,
          {
            path: `${folder}${resolved.fileName}`,
            sha512: resolved.sha512,
            fileSize: resolved.fileSize,
            source: resolved.source,
          },
          entry.versionId,
        );
        requested.current.delete(hit.projectId);
        setNewer((prev) => {
          const { [hit.projectId]: _gone, ...rest } = prev;
          return rest;
        });
        toast.success(t("updated", { name: hit.name }));
        await refreshPack();
        onChanged();
      } catch (err) {
        toast.error((err as { message?: string })?.message ?? t("updateError", { name: hit.name }));
      } finally {
        setBusyKey(null);
      }
    },
    [busyKey, onChanged, refreshPack, slug, t],
  );

  // ── Undo ──────────────────────────────────────────────────────────────────
  const undo = useCallback(
    async (items: SessionItem[]) => {
      if (busyKey || items.length === 0) return;
      const paths = items.flatMap((i) => i.paths);
      setBusyKey("undo");
      try {
        await removeFiles(slug, paths);
        const gone = new Set(items.map((i) => i.projectId));
        setSession((prev) => prev.filter((s) => !gone.has(s.projectId)));
        // The row and the tray already show the undo; no toast.
        await refreshPack();
        onChanged();
      } catch (err) {
        toast.error((err as { message?: string })?.message ?? t("undoError"));
      } finally {
        setBusyKey(null);
      }
    },
    [busyKey, onChanged, refreshPack, slug, t],
  );

  // ── Other sources: a link, a file from the computer ───────────────────────
  /** The one path that must download to add: a raw URL has no published hash to
   *  borrow, and PackFile.sha512 is mandatory. */
  const addByUrl = useCallback(async () => {
    const trimmed = url.trim();
    if (!trimmed || urlBusy) return;
    setUrlBusy(true);
    setProgress(t("hashProgress"));
    const priorProjects = new Set(inPackRef.current.keys());
    const priorPaths = new Set(filesRef.current.map((f) => f.path));
    try {
      const resolved = await getCatalog().resolve({
        kind: "url",
        url: trimmed,
      });
      if (!resolved) {
        toast.error(t("addLinkError"));
        return;
      }
      const name = resolved.fileName || fileNameOfUrl(trimmed);
      // A link can point at a Modrinth file; then the project knows its sides.
      const src = resolved.source as { kind?: string; projectId?: string };
      const project =
        src.kind === "modrinth" && src.projectId
          ? await summaryOf(src.projectId)
          : undefined;
      const entry = {
        path: `${defaultFolder(name)}/${name}`,
        sha512: resolved.sha512,
        fileSize: resolved.fileSize,
        source: resolved.source,
        env: project
          ? envFromSides(project.clientSide, project.serverSide)
          : undefined,
      };
      await addFiles(slug, [entry]);
      record(
        { projectId: `local:${resolved.sha512}`, name },
        [{ ...entry, projectId: `local:${resolved.sha512}` }],
        priorProjects,
        priorPaths,
      );
      setUrl("");
      setLinkOpen(false);
      toast.success(t("addedMessage", { name }));
      await refreshPack();
      onChanged();
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? t("addLinkError"));
    } finally {
      setUrlBusy(false);
      setProgress(null);
    }
  }, [onChanged, record, refreshPack, slug, t, url, urlBusy]);

  /** A .jar/.zip from the player's disk. Stored in the local blob store and
   *  referenced as an `override` — what every other file without a public URL
   *  already is — then added through the same `addFiles` as anything else. */
  const addLocalFiles = useCallback(
    async (paths?: string[]) => {
      if (busyKey) return;
      const queue: Array<string | undefined> = paths && paths.length > 0 ? paths : [undefined];
      for (const path of queue) {
        if (path && !isAddableFile(path)) {
          toast.error(t("localFileError"));
          continue;
        }
        setBusyKey("local");
        setProgress(t("hashProgress"));
        const priorProjects = new Set(inPackRef.current.keys());
        const priorPaths = new Set(filesRef.current.map((f) => f.path));
        try {
          const prepared = await localFilePrepare(path);
          if (!prepared) continue; // cancelled the picker
          const type = localFileType(prepared.fileName, tab);
          const entry = {
            path: `${defaultFolder(prepared.fileName, type)}/${prepared.fileName}`,
            sha512: prepared.sha512,
            fileSize: prepared.fileSize,
            source: prepared.source,
          };
          await addFiles(slug, [entry]);
          record(
            { projectId: `local:${prepared.sha512}`, name: prepared.fileName },
            [{ ...entry, projectId: `local:${prepared.sha512}` }],
            priorProjects,
            priorPaths,
          );
          toast.success(t("addedMessage", { name: prepared.fileName }));
          await refreshPack();
          onChanged();
        } catch (err) {
          toast.error((err as { message?: string })?.message ?? t("addModError"));
        } finally {
          setBusyKey(null);
          setProgress(null);
        }
      }
    },
    [busyKey, onChanged, record, refreshPack, slug, t, tab],
  );
  const addLocalRef = useRef(addLocalFiles);
  addLocalRef.current = addLocalFiles;

  useEffect(
    () =>
      onFileDrop((event) => {
        if (event.type === "drop") {
          setDragging(false);
          void addLocalRef.current(event.paths);
        } else {
          setDragging(event.type !== "leave");
        }
      }),
    [],
  );

  // ── Rendering helpers ─────────────────────────────────────────────────────
  const numbers = useMemo(
    () => new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }),
    [locale],
  );
  const full = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const categoryName = useCallback(
    (id: string, name?: string) => {
      const key = `category.${id}`;
      const text = t(key);
      return text === `browse.${key}` ? (name ?? id) : text;
    },
    [t],
  );

  const sideText = {
    client: t("sideTagClient"),
    server: t("sideTagServer"),
    both: t("sideTagBoth"),
  };
  const rowText: RowText = {
    add: t("rowAdd"),
    update: t("rowUpdate"),
    youHave: (version) => t("youHave", { version }),
    addedNow: t("addedNow"),
    undo: t("undo"),
    inPack: t("inPackTag"),
    newVersion: t("newVersion"),
    needs: (name) => t("needs", { name }),
    age: (age) =>
      age.unit === "today"
        ? t("ageToday")
        : t(`age${age.unit[0].toUpperCase()}${age.unit.slice(1)}`, { n: age.n }),
    side: sideText,
  };
  const detailText: DetailText = {
    addToPack: t("panelAdd", { pack: packName }),
    updateTo: (version) => t("panelUpdate", { version }),
    inPack: t("inPackTag"),
    loading: t("panelLoading"),
    links: {
      modrinth: t("linkModrinth"),
      source: t("linkSource"),
      discord: t("linkDiscord"),
    },
    inPackBox: t("inPackBox"),
    have: t("have"),
    willInstall: t("willInstall"),
    worksOn: t("worksOn"),
    side: sideText,
    sideNote: { client: t("sideNoteClient"), server: t("sideNoteServer") },
    needsBox: t("needsBox"),
    depInPack: t("depInPack"),
    depWillAdd: t("depWillAdd"),
    versionsBox: t("versionsBox"),
    noVersions: t("noVersions"),
    choose: t("choose"),
    installedVersion: t("installedVersion"),
    releaseType: { release: t("release"), beta: t("beta"), alpha: t("alpha") },
    category: (id) => categoryName(id),
  };

  const tabLabel: Record<BrowseType, string> = {
    mod: t("tabMod"),
    shader: t("tabShader"),
    resourcepack: t("tabResourcepack"),
    datapack: t("tabDatapack"),
  };
  const placeholder: Record<BrowseType, string> = {
    mod: t("searchMod"),
    shader: t("searchShader"),
    resourcepack: t("searchResourcepack"),
    datapack: t("searchDatapack"),
  };

  const actionOf = (hit: ModSearchHit): RowAction => {
    if (sessionIds.has(hit.projectId)) return { kind: "added" };
    const entry = inPack.get(hit.projectId);
    if (!entry) return { kind: "add" };
    const info = newer[hit.projectId];
    return info?.target ? { kind: "update", have: info.have } : { kind: "inPack" };
  };

  const detailLoader =
    tab === "mod" && selected
      ? effectiveLoader(selected, catalogLoader, search.connectorOn)
      : undefined;

  const trayRoots = session.map((s) => s.name);
  const trayDeps = session.reduce((n, s) => n + s.deps.length, 0);
  const total = side === "any" ? search.total : shown.length;

  if (!minecraft) {
    return (
      <p className="px-8 py-7 text-13 text-txt-dim">{t("labels.needMinecraftLead")}</p>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="flex items-end gap-6 px-8 pb-3.5 pt-5">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="focus-ring mb-1.5 flex items-center gap-1.5 text-13 text-txt-muted hover:text-accent-bright"
          >
            <Icon name="back" size={13} /> {packName}
          </button>
          <h1 className="font-display text-32/none font-extrabold uppercase tracking-text text-txt">
            {t("title")}
          </h1>
          <p className="mt-2 text-13 text-txt-muted">
            {t(loaderName(loader) ? "context" : "contextNoLoader", {
              pack: packName,
              mc: minecraft,
              loader: loaderName(loader),
            })}
          </p>
        </div>
        <Popover
          align="end"
          aria-label={t("otherSources")}
          className="w-[21.25rem] p-1.5"
          trigger={
            <Button voice="quiet" iconRight="chevronDown">
              {t("otherSources")}
            </Button>
          }
        >
          {({ close }) => (
            <>
              <SourceItem
                icon="link"
                title={t("pasteLink")}
                hint={t("pasteLinkHint")}
                onClick={() => {
                  close();
                  setLinkOpen(true);
                }}
              />
              <SourceItem
                icon="folder"
                title={t("localFile")}
                hint={t("localFileHint")}
                onClick={() => {
                  close();
                  void addLocalFiles();
                }}
              />
            </>
          )}
        </Popover>
      </div>

      {linkOpen && (
        <div className="flex items-center justify-end gap-2 px-8 pb-3">
          <div className="w-full max-w-[26.25rem]">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={t("urlPlaceholder")}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") void addByUrl();
              }}
            />
          </div>
          <Button
            size="sm"
            icon="link"
            loading={urlBusy}
            disabled={urlBusy || !url.trim()}
            onClick={() => void addByUrl()}
          >
            {t("addButton")}
          </Button>
          <button
            type="button"
            aria-label={t("linkClose")}
            onClick={() => setLinkOpen(false)}
            className="focus-ring grid size-8 place-items-center text-txt-dim hover:text-txt"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      {/* Type tabs */}
      <Tabs
        aria-label={t("tabsLabel")}
        className="mx-8 shrink-0"
        value={tab}
        onChange={(v) => {
          setSelected(null);
          search.setProjectType(v as BrowseType);
        }}
        tabs={BROWSE_TYPES.map((type) => ({
          value: type,
          label: (
            <>
              {tabLabel[type]}
              {counts[type] > 0 && (
                <span className="ml-1.5 font-body text-13 font-normal normal-case tracking-normal text-txt-dim">
                  {type === tab
                    ? t("inPackCount", { count: counts[type] })
                    : counts[type]}
                </span>
              )}
            </>
          ),
        }))}
      />

      {/* Search, sort, hide, connector */}
      <div className="flex shrink-0 flex-wrap items-center gap-2.5 px-8 pb-2.5 pt-3.5">
        <div className="min-w-[12.5rem] flex-1">
          <Input
            value={search.query}
            onChange={(e) => search.setQuery(e.target.value)}
            placeholder={placeholder[tab]}
          />
        </div>
        <div className="min-w-[14rem]">
          <Select
            value={search.sort}
            onChange={(v) => search.setSort(v as typeof search.sort)}
            label={t("sortLabel")}
            labelPosition="inside"
            options={[
              { value: "downloads", label: t("sortDownloads") },
              { value: "follows", label: t("sortFollows") },
              { value: "updated", label: t("sortUpdated") },
              { value: "relevance", label: t("sortRelevance") },
            ]}
          />
        </div>
        <SwitchLabel
          checked={hideMine}
          onChange={setHideMine}
          label={t("hideMine")}
        />
        {/* Only where it can do something: on a shader or resource-pack tab the
            switch would render and change nothing, which reads as broken. */}
        {connectorAvailable && tab === "mod" && (
          <SwitchLabel
            checked={connectorEnabled}
            onChange={(on) => {
              setConnectorChoice(on);
              setSelected(null);
            }}
            label={t("labels.connectorToggle")}
            title={t("labels.connectorHint")}
          />
        )}
      </div>

      {search.connectorOn && (
        <p className="mx-8 mb-2.5 shrink-0 border border-solid border-line bg-panel px-3 py-2 text-12 text-txt-dim">
          {t("labels.connectorNote")}
        </p>
      )}

      {/* Category and side chips */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 px-8 pb-3">
        <span className="mr-0.5 text-13 text-txt-dim">{t("categoryLabel")}</span>
        <FilterChip
          on={search.category === ""}
          onClick={() => search.setCategory("")}
        >
          {t("allCategories")}
        </FilterChip>
        {search.categories.map((c) => (
          <FilterChip
            key={c.id}
            on={search.category === c.id}
            onClick={() => search.setCategory(c.id)}
          >
            {categoryName(c.id, c.name)}
          </FilterChip>
        ))}
        <span className="w-4" />
        <span className="mr-0.5 text-13 text-txt-dim">{t("sideLabel")}</span>
        {(
          [
            ["any", t("sideAny")],
            ["client", t("sideClient")],
            ["server", t("sideServer")],
          ] as const
        ).map(([value, label]) => (
          <FilterChip key={value} on={side === value} onClick={() => setSide(value)}>
            {label}
          </FilterChip>
        ))}
      </div>

      {/* Rows and the side panel */}
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_26.875rem] border-t border-solid border-line">
        <ResultsList
          head={
            <span>
              {t("resultsCount", { count: total, n: full.format(total) })}
              {hideMine && hidden > 0 && ` · ${t("hiddenCount", { count: hidden })}`}
            </span>
          }
          hint={t("columnsHint")}
          loading={search.loading}
          empty={shown.length === 0}
          emptyText={t("noResults")}
          rootRef={rootRef}
          sentinelRef={sentinelRef}
        >
          {shown.map((hit) => (
            <ResultRow
              key={hit.projectId}
              hit={hit}
              action={actionOf(hit)}
              selected={selected?.projectId === hit.projectId}
              busy={busyKey === hit.projectId}
              locked={busyKey !== null}
              downloads={numbers.format(hit.downloads)}
              age={relativeAge(hit.updatedAt)}
              needs={needs[hit.projectId] ?? []}
              newer={
                !sessionIds.has(hit.projectId) &&
                Boolean(newer[hit.projectId]?.target)
              }
              text={rowText}
              onSelect={() => setSelected(hit)}
              onAdd={() => void quickAdd(hit)}
              onUpdate={() => {
                const target = newer[hit.projectId]?.target;
                if (target) void swapTo(hit, target);
              }}
              onUndo={() => {
                const item = session.find((s) => s.projectId === hit.projectId);
                if (item) void undo([item]);
              }}
            />
          ))}
        </ResultsList>

        <aside className="flex min-h-0 flex-col overflow-hidden border-l border-solid border-line bg-panel px-6 py-5">
          {selected ? (
            <ProjectPanel
              key={selected.projectId}
              hit={selected}
              downloads={numbers.format(selected.downloads)}
              minecraft={minecraft}
              loader={detailLoader}
              entry={inPack.get(selected.projectId) as PackProject | undefined}
              addedNow={sessionIds.has(selected.projectId)}
              inPackIds={inPackIds}
              busy={busyKey === selected.projectId}
              locked={busyKey !== null}
              text={detailText}
              onDepsKnown={onDepsKnown}
              onAdd={(file) =>
                file ? void addProject(selected, file, tab) : void quickAdd(selected)
              }
              onUpdate={(file) => void swapTo(selected, file)}
            />
          ) : (
            <p className="text-13 text-txt-dim">{t("panelEmpty")}</p>
          )}
        </aside>
      </div>

      {progress && (
        <span className="flex shrink-0 items-center gap-2 px-8 py-1.5 font-mono text-11 text-txt-dim">
          <Spinner size={12} /> {progress}
        </span>
      )}

      {/* Session tray */}
      {session.length > 0 && (
        <div className="flex shrink-0 items-center gap-4 border-t border-solid border-line-2 bg-panel px-8 py-2.5">
          <span className="font-display text-20/none font-extrabold text-ok">
            {session.length}
          </span>
          <span className="min-w-0 text-14 text-txt">
            <span className="text-txt-muted">
              {t("trayCount", { count: session.length })}
            </span>
            {" · "}
            {trayRoots.join(", ")}
            {trayDeps > 0 && (
              <span className="text-txt-muted"> ({t("trayDeps", { count: trayDeps })})</span>
            )}
          </span>
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() => void undo(session)}
            className="focus-ring text-14 text-accent-bright hover:underline disabled:opacity-disabled"
          >
            {t("undoAll")}
          </button>
          <span className="flex-1" />
          <Button size="sm" variant="pri" onClick={onBack}>
            {t("backButton")}
          </Button>
        </div>
      )}

      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-base/80">
          <div className="flex flex-col items-center gap-1.5 border-2 border-dashed border-accent px-12 py-8 text-center">
            <Icon name="folder" size={28} />
            <p className="font-display text-18/none font-bold uppercase text-txt">
              {t("dropTitle")}
            </p>
            <p className="text-13 text-txt-muted">{t("dropHint")}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function SourceItem({
  icon,
  title,
  hint,
  onClick,
}: {
  icon: "link" | "folder";
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-inset grid w-full grid-cols-[1.25rem_1fr] gap-2.5 px-3 py-2.5 text-left text-14 text-txt hover:bg-panel-2"
    >
      <Icon name={icon} size={16} />
      <span>
        {title}
        <small className="block text-13 text-txt-dim">{hint}</small>
      </span>
    </button>
  );
}

function SwitchLabel({
  checked,
  onChange,
  label,
  title,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  label: string;
  title?: string;
}) {
  return (
    <div className="ml-1.5 flex items-center gap-2 text-13 text-txt" title={title}>
      <Toggle checked={checked} onChange={onChange} aria-label={label} />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => onChange(!checked)}
        className="cursor-pointer"
      >
        {label}
      </button>
    </div>
  );
}

function FilterChip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "focus-ring flex h-7 items-center border border-solid px-3 text-13",
        on
          ? "border-line-2 bg-panel-2 text-txt shadow-[inset_3px_0_0_var(--accent)]"
          : "border-line text-txt-muted hover:text-txt",
      )}
    >
      {children}
    </button>
  );
}
