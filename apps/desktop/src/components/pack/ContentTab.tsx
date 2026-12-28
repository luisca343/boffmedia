import { packUpdates, reconcileScan, rowStatus, statusEligible, summarize, updateFor, updateKey } from "./updateCache";
import { ModSourceDialog } from "./ModSourceDialog";
import { ContentIcon } from "./ContentIcon";
import { isModLocked, setModLocked } from "../../services/modVersions";
import { useApp } from "../../state/app";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { KeyboardEvent } from "react";

import {
  StatusTag,
  type Tone,
  Banner,
  Button,
  Empty,
  Icon,
  IconButton,
  type IconName,
  Input,
  Menu,
  type MenuItem,
  Modal,
  Seg,
  Skeleton,
  Spinner,
  Toggle,
  Tooltip,
  ProjectModal,
  cn,
  getCatalog,
  projectUrl,
  toast,
  useFormat,
} from "@boffmedia/ui";

import { useT } from "../../i18n";
import {
  catalogVersions,
  instanceExtraDelete,
  instanceExtraSetEnabled,
  instanceFeatureSet,
  instanceInstallFiles,
  instanceModGraph,
  instanceOptionalModel,
  instanceOptionalSet,
  localPackGet,
  onContentFile,
  openUrl,
  packManifestCached,
} from "../../runtime";
import type { HandJar, ModGraph, OptionalGroup } from "../../services/types";
import { HAND_MODS_CHANGED, handModKey } from "../../services/handMods";
import { adoptMod, removeFile, replaceFile } from "../../services/localPackEdit";
import { formatBytes } from "../../utils/format";
import { HandModsNotice, useHandMods } from "./HandMods";
import { UpdateReview } from "./UpdateReview";
import { type OpError, failureReason, toOpError } from "./updateFailure";
import {
  type ContentCategory,
  type ContentRow,
  categoryOf,
  findUpdates,
  compatibleVersions,
  identifyRows,
  needsMatch,
  usePackContent,
} from "./usePackContent";

// The installed half of the pack: what is in it, whether each file is switched
// on, and — for a local pack — the actions that change that.
//
// A MANAGED pack is deliberately read-only here. Its file list is the server's
// manifest, and the install pass re-derives it from that manifest every time;
// a delete or a version swap would be silently undone on the next launch, which
// is worse than not offering it. The optional-file toggles are the one
// exception, because the manifest itself declares those as the player's choice.

/** How old a scan may be before opening the pack checks everything again. */
const AUTO_CHECK_AGE = 60 * 60 * 1000;

/** One fixed-width cell per action, so the version column and every control
 *  line up down the list whether or not a row has that action. */
type Slot = "update" | "versions" | "toggle" | "trash" | "more";
const SLOT_WIDTH: Record<Slot, string> = {
  update: "w-8",
  versions: "w-8",
  toggle: "w-12",
  trash: "w-8",
  more: "w-8",
};

export function ContentTab({
  slug,
  isLocal,
  minecraft,
  loader,
  onBrowse,
  onChanged,
  packPinned = false,
  refreshKey = 0,
}: {
  slug: string;
  isLocal: boolean;
  minecraft: string;
  loader: string | null;
  onBrowse: () => void;
  onChanged: () => void;
  /** Bumped by the page when an install or a launch finishes. The rows report
   *  what is on disk, and nothing inside this component knows that changed. */
  packPinned?: boolean;
  refreshKey?: number;
}) {
  const t = useT("content");
  const fmt = useFormat();
  const { rows: inventory, loading, naming, reload, setRows } = usePackContent(
    slug,
    isLocal,
    true,
    refreshKey,
  );

  const [lockRevision, setLockRevision] = useState(0);
  const updates = packUpdates(slug, minecraft, loader);
  const latestInventory = useRef(inventory);
  latestInventory.current = inventory;
  const scan = useSyncExternalStore(updates.subscribe, updates.read);
  // Which option owns which file. Read from the same model the options panel
  // renders, so a row's switch and that panel can never disagree.
  const [groups, setGroups] = useState<OptionalGroup[]>([]);
  useEffect(() => {
    let live = true;
    void instanceOptionalModel(slug).then(g => { if (live) setGroups(g); });
    return () => { live = false; };
  }, [slug, refreshKey, inventory.length]);
  const featureByPath = useMemo(() => {
    const map = new Map<string, { id: string; name: string; enabled: boolean }>();
    for (const feature of groups.flatMap(g => g.features)) {
      for (const path of feature.paths) {
        map.set(path.replace(/\\/g, "/").toLowerCase(), { id: feature.id, name: feature.name, enabled: feature.enabled });
      }
    }
    return map;
  }, [groups]);
  const rows = useMemo(() => inventory.map(base => {
    const owner = featureByPath.get(base.path.toLowerCase());
    const row = owner ? { ...base, enabled: owner.enabled, feature: { id: owner.id, name: owner.name } } : base;
    if (!isLocal || packPinned || isModLocked(slug, row.lockId)) return row;
    const entry = scan.entries[updateKey(row, minecraft, loader)];
    const update = updateFor(entry, row);
    return update ? { ...row, update } : row;
  }), [inventory, featureByPath, scan, isLocal, packPinned, slug, minecraft, loader, lockRevision]);

  // Why the last update of a row failed. Keyed like the scan cache, so a changed
  // file (new version, other path) drops it by itself; never persisted.
  const [sessionErrors, setSessionErrors] = useState<Map<string, OpError>>(() => new Map());
  useEffect(() => setSessionErrors(prev => (prev.size ? new Map() : prev)), [slug]);
  // The pack on screen now, so a check that finishes after a pack switch drops its errors.
  const currentSlug = useRef(slug);
  currentSlug.current = slug;
  const setOpError = (key: string, error: OpError | null) => setSessionErrors(prev => {
    if (!error && !prev.has(key)) return prev;
    const next = new Map(prev);
    if (error) next.set(key, error);
    else next.delete(key);
    return next;
  });

  // One status per row feeds the chips, the summary line and the counters.
  const { statusByPath, summary } = useMemo(() => {
    const now = Date.now();
    const byPath = new Map<string, NonNullable<ReturnType<typeof rowStatus>>>();
    for (const row of rows) {
      const key = updateKey(row, minecraft, loader);
      const status = rowStatus(row, scan.entries[key], {
        eligible: statusEligible(row, { isLocal, packPinned }),
        locked: isModLocked(slug, row.lockId),
        opError: sessionErrors.get(key),
        now,
      });
      if (status) byPath.set(row.path, status);
    }
    return { statusByPath: byPath, summary: summarize(byPath.values()) };
  }, [rows, scan, sessionErrors, isLocal, packPinned, slug, minecraft, loader, lockRevision]);

  const CATEGORY_LABEL: Record<Exclude<ContentCategory, "all">, string> = {
    mod: t("categories.mod"),
    shader: t("categories.shader"),
    resourcepack: t("categories.resourcepack"),
    update: t("categories.update"),
  };

  const KIND_LABEL: Record<ContentRow["kind"], string> = {
    modrinth: t("kinds.modrinth"),
    curseforge: t("kinds.curseforge"),
    url: t("kinds.url"),
    override: t("kinds.override"),
    manual: t("kinds.manual"),
  };
  // Deleting a manual file is irreversible in a way removing a pack file is
  // not: the launcher never had a copy and cannot fetch it again. Pack files
  // keep the existing one-click behaviour.
  const [confirmDelete, setConfirmDelete] = useState<ContentRow | null>(null);
  // The row whose project page is open, IN the launcher. Held as the row
  // rather than the id so the modal can show its name from the first frame
  // instead of waiting for the fetch to name it.
  const [viewing, setViewing] = useState<ContentRow | null>(null);
  /** A disable or delete that something else needs, held until the player
   *  confirms. Carries the action so one dialog serves both. */
  const [confirmBreak, setConfirmBreak] = useState<{
    row: ContentRow;
    names: string[];
    action: "toggle" | "delete";
  } | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ContentCategory>("mod");
  const [busyPath, setBusyPath] = useState<string | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updatingAll, setUpdatingAll] = useState(false);
  const [reviewRows, setReviewRows] = useState<ContentRow[] | null>(null);
  const [updateProgress, setUpdateProgress] = useState<string | null>(null);
  const [graph, setGraph] = useState<ModGraph | null>(null);

  // Keyed on the FILE SET, not on a reload counter. An update renames a jar —
  // the version is in the filename — so a graph read before it would annotate a
  // row that no longer exists and miss the one that replaced it. Row identity is
  // the path, so this re-reads exactly when the graph could have changed and not
  // on every unrelated re-render.
  const pathsKey = rows.map((r) => r.path).join("|");
  useEffect(() => {
    let live = true;
    void instanceModGraph(slug).then((g) => {
      if (live) setGraph(g);
    });
    return () => {
      live = false;
    };
  }, [slug, pathsKey]);

  // Jars swapped in the file explorer. Read again when the file set changes, and
  // the rows follow in turn: a jar copied in while the tab is open is new here.
  const th = useT("handMods");
  const hand = useHandMods(slug, isLocal && !packPinned && !loading, `${refreshKey}|${pathsKey}`);
  const handKey = hand.ready ? `${slug}|${hand.items.map(handModKey).join("|")}` : null;
  const seenHandKey = useRef<string | null>(null);
  useEffect(() => {
    if (handKey === null) return;
    const seen = seenHandKey.current;
    seenHandKey.current = handKey;
    if (seen !== null && seen !== handKey && seen.startsWith(`${slug}|`)) reload();
  }, [handKey, slug, reload]);

  const displayName = (path: string): string =>
    rows.find((r) => r.path === path)?.name ?? path.split("/").pop() ?? path;

  /** Files that would break without `path`, as display names where we have one.
   *  Falls back to the bare filename for a jar the content list does not carry
   *  (a nested or manual one). */
  const neededBy = (path: string): string[] =>
    (graph?.dependents[path] ?? []).map(displayName);

  /** The dependents that are ON and would break if `path` went away. Only
   *  enabled ones: warning about a mod that is already off would be a dialog
   *  the player has to dismiss to do something harmless. */
  const wouldBreak = (path: string): string[] =>
    (graph?.dependents[path] ?? [])
      .filter((p) => rows.find((r) => r.path === p)?.enabled !== false)
      .map(displayName);

  /** What is broken RIGHT NOW, keyed by the file that will fail to load. Read
   *  from the graph rather than derived here, so a break caused outside the app
   *  — a jar deleted by hand, an update that dropped a dependency — shows up the
   *  same as one caused by a toggle. */
  const brokenByPath = useMemo(() => {
    const map = new Map<string, { modId: string; reason: string; to: string }[]>();
    for (const b of graph?.broken ?? []) {
      map.set(b.from, [
        ...(map.get(b.from) ?? []),
        { modId: b.modId, reason: b.reason, to: b.to },
      ]);
    }
    return map;
  }, [graph]);
  // Paths currently being fetched by the add-a-mod shortcut. Lowercased,
  // because the rows carry the manifest's casing and the events carry the
  // instance's.
  const [downloading, setDownloading] = useState<Set<string>>(() => new Set());

  // Adding a mod downloads it in the background, so the rows this component
  // read a moment ago go stale one file at a time. Refetching per file would be
  // a Modrinth round trip per jar of a dependency closure, so completions are
  // coalesced into one reload shortly after the last of them.
  //
  // A finished file stays in `downloading` until that reload lands, rather than
  // being dropped the moment its event arrives: the row's `installed` still
  // reads false until the refetch, so clearing early would flash "sin instalar"
  // between the spinner and the truth — the exact badge this whole change is
  // about.
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Paths that produced a download event, so a refused single download (no
  // event at all) can say so instead of doing nothing.
  const eventPaths = useRef(new Set<string>());
  // Read through refs so the subscription survives a re-render. `onChanged` is
  // `reloadPacks`, rebuilt on every render of the app provider; in the deps it
  // would tear the listener down and back up in a loop.
  const latest = useRef({ reload, onChanged, t });
  latest.current = { reload, onChanged, t };
  useEffect(() => {
    const stop = onContentFile((event) => {
      if (event.slug !== slug) return;
      const key = event.path.toLowerCase();
      eventPaths.current.add(key);
      if (event.state === "downloading") {
        setDownloading((prev) => new Set(prev).add(key));
        return;
      }
      if (event.state === "error") {
        setDownloading((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
        toast.error(
          event.error ?? latest.current.t("downloadError", { name: event.path }),
        );
      }
      if (settle.current) clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        settle.current = null;
        setDownloading(new Set());
        latest.current.reload();
        latest.current.onChanged();
      }, 400);
    });
    return () => {
      stop();
      if (settle.current) clearTimeout(settle.current);
    };
  }, [slug]);

  const { sessionBusy } = useApp();
  const [versionRow, setVersionRow] = useState<ContentRow | null>(null);
  const [choices, setChoices] = useState<Awaited<
    ReturnType<typeof catalogVersions>
  > | null>(null);
  const [sourceRow, setSourceRow] = useState<ContentRow | null>(null);
  const [identify, setIdentify] = useState<ContentRow | "all" | null>(null);
  const [progress, setProgress] = useState<string>("");
  const [choiceError, setChoiceError] = useState(false);
  // A check only reads the catalog, so it never holds the toggles and the
  // delete button: with the check starting by itself on open, it would lock
  // the list every time the tab appears. Edits made meanwhile are safe — the
  // scan is keyed by file, so an entry for a replaced jar is simply never read.
  const writeBusy = sessionBusy || busyPath !== null || updatingAll;
  useEffect(() => {
    setVersionRow(null);
    setSourceRow(null);
    setIdentify(null);
    setReviewRows(null);
  }, [slug]);
  useEffect(() => {
    if (!versionRow?.projectId) return;
    let live = true;
    setChoices(null);
    setChoiceError(false);
    void compatibleVersions(versionRow, minecraft, loader)
      .then(files => { if (live) setChoices(files); })
      .catch(() => { if (live) setChoiceError(true); });
    return () => {
      live = false;
    };
  }, [versionRow, minecraft, loader]);

  const toggleLock = (row: ContentRow) => {
    if (!row.lockId || !isLocal || writeBusy || packPinned) return;
    try {
      const locked = !isModLocked(slug, row.lockId);
      setModLocked(slug, row.lockId, locked);
      setLockRevision((value) => value + 1);
      toast.success(t(locked ? "lockedNotice" : "unlockedNotice", { name: row.name }));
    } catch {
      toast.error(t("lockFailed"));
    }
  };

  const pendingUpdates = rows.filter(r => r.update);
  const updateCount = pendingUpdates.length;
  useEffect(() => {
    if (!loading && !updateCount && category === "update") setCategory("mod");
  }, [category, updateCount, loading]);

  const inFilter = useMemo(
    () => rows.filter((row) => category === "update" ? !!row.update : category === "all" || categoryOf(row) === category).length,
    [rows, category],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (category === "update" ? !row.update : category !== "all" && categoryOf(row) !== category) return false;
        if (!needle) return true;
        return (
          row.name.toLowerCase().includes(needle) ||
          row.fileName.toLowerCase().includes(needle)
        );
      })
      // Pending updates first, then A-Z. `row.update` is already dropped for a
      // locked mod and for a pinned or managed pack, so a locked mod with a
      // newer version sorts with the rest instead of floating to the top.
      .sort((a, b) =>
        Number(!!b.update) - Number(!!a.update) ||
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }, [rows, query, category]);

  // The action cells this pack can ever show. Fixed per pack rather than per
  // row, so a row without an update still keeps the update cell's width.
  const slots: Slot[] = [
    ...(isLocal && !packPinned ? (["update", "versions"] as const) : []),
    ...(isLocal || rows.some((r) => r.optional || r.manual || r.feature) ? (["toggle"] as const) : []),
    ...(isLocal || rows.some((r) => r.manual) ? (["trash"] as const) : []),
    ...(isLocal && !packPinned ? (["more"] as const) : []),
  ];
  // A pack that was never installed has every file missing; per-row downloads
  // only make sense once an install exists to add the file to.
  const anyInstalled = rows.some(r => r.installed);
  const listGrid = "grid-cols-[2.25rem_minmax(0,1fr)_auto] md:grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,13rem)_auto]";

  const unlocked = rows.filter(r => !r.localOnly && r.lockId && !isModLocked(slug, r.lockId) &&
    (r.isMod || r.kind === "modrinth"));
  const unknownCount = unlocked.filter(needsMatch).length;

  // What the automatic check covers: identified files of a local pack that
  // is not pinned. Keyed by file so adding, replacing or locking a mod changes it.
  const checkable = unlocked.filter(r => r.projectId && r.versionId && !r.manual &&
    (r.kind === "modrinth" || r.kind === "curseforge"));
  const checkableKey = checkable.map(r => updateKey(r, minecraft, loader)).sort().join("|");
  // Each (pack, file set, hour) gets one automatic attempt, whatever its
  // outcome: a check that fails offline must not retry in a loop.
  const autoTried = useRef(new Set<string>());

  /** `silent` is the automatic check: no toast either way, the status line
   *  carries the result. `only` limits it to rows the scan has never seen. */
  const checkUpdates = async (
    target?: ContentRow | "all",
    useFallback = true,
    { silent = false, only }: { silent?: boolean; only?: ContentRow[] } = {},
  ) => {
    const checkSlug = slug;
    if (writeBusy || checkingUpdates || !isLocal || packPinned) return;
    setIdentify(null);
    setCheckingUpdates(true);
    setProgress(t("checkingUpdates"));
    try {
      const single = target && target !== "all";
      const input = single ? [target] : only ?? unlocked;
      let fallbackFailed = false;
      const candidates = target ? await identifyRows(input, useFallback ? slug : undefined, () => { fallbackFailed = true; }) : input;
      if (fallbackFailed) toast.error(t("fallbackFailed"));
      const byPath = new Map(candidates.map(r => [r.path, r]));
      if (target) setRows(prev => prev.map(row => {
          const match = byPath.get(row.path);
          if (!match || match.lockId !== row.lockId) return row;
          return {
            ...row,
            ...(needsMatch(row) && match.projectId ? {
              projectId: match.projectId, versionId: match.versionId,
              kind: match.kind, versionLabel: match.versionLabel, restricted: match.restricted,
              name: match.name, iconUrl: match.iconUrl, author: match.author,
            } : {}),
          };
        }));
      if (single) {
        if (candidates[0].projectId) setVersionRow(candidates[0]);
        else if (!fallbackFailed) toast.error(t("noMatch"));
        return;
      }
      const result = await findUpdates(candidates, minecraft, loader, (done, total) =>
        setProgress(t("scanProgress", { done, total })),
      );
      // The inventory as it is NOW: a mod added while the check ran keeps
      // whatever entry it got in the meantime.
      const before = updates.read();
      const next = reconcileScan(before, latestInventory.current, candidates, result, minecraft, loader);
      // A check of only the new files does not make the rest any fresher, so
      // «comprobado hace…» keeps the time of the last full check.
      updates.save(only && before.at > 0 ? { ...next, at: before.at } : next);
      // A fresh check supersedes whatever an earlier update attempt left behind,
      // and a lookup that failed for a known reason (CurseForge down, no session)
      // keeps that reason on its row instead of the generic one.
      const checkErrors = new Map<string, OpError>();
      for (const r of candidates) {
        const code = result.failureCodes.get(r.path);
        if (code) checkErrors.set(updateKey(r, minecraft, loader), { code, message: "", fromCheck: true });
      }
      if (currentSlug.current === checkSlug) setSessionErrors(prev => {
        const keys = candidates.map(r => updateKey(r, minecraft, loader)).filter(k => prev.has(k));
        if (!keys.length && !checkErrors.size) return prev;
        const next = new Map(prev);
        keys.forEach(k => next.delete(k));
        checkErrors.forEach((error, k) => next.set(k, error));
        return next;
      });
      const { failed, found } = result;
      const firstKnown = checkErrors.values().next().value;
      if (silent) return;
      if (failed) toast.error(firstKnown ? failureReason(firstKnown, t) : t("updateCheckError"));
      else if (found.size) toast.success(t("updateAvailable", { count: found.size }));
    } catch {
      if (!silent) toast.error(t("updateCheckError"));
    } finally {
      setCheckingUpdates(false);
      setProgress("");
    }
  };

  // Like Modrinth's app: opening the content of an own pack checks it without
  // a click. Only identified files — sending hashes of unknown jars stays
  // behind the consent dialog. A scan older than an hour re-checks everything;
  // a fresher one checks just the files it has never seen (a mod added since).
  // The delay lets the first metadata pass settle, so files it identifies by
  // hash are part of the same check instead of a second one.
  useEffect(() => {
    if (loading || !isLocal || packPinned || writeBusy || checkingUpdates || !checkableKey) return;
    const stale = Date.now() - scan.at > AUTO_CHECK_AGE;
    const unseen = checkable.filter(r => statusByPath.get(r.path)?.base === "unchecked");
    if (!stale && unseen.length === 0) return;
    const key = `${slug}|${checkableKey}|${Math.floor(Date.now() / AUTO_CHECK_AGE)}`;
    if (autoTried.current.has(key)) return;
    const timer = setTimeout(() => {
      autoTried.current.add(key);
      void checkUpdates(undefined, true, { silent: true, only: stale ? undefined : unseen });
    }, 1500);
    return () => clearTimeout(timer);
    // `checkable` and `checkUpdates` are rebuilt every render; `checkableKey`
    // and the scan stand for everything they read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, isLocal, packPinned, writeBusy, checkingUpdates, checkableKey, slug, scan.at, statusByPath]);

  /** Repoint one entry at a different provider version. Resolving gives us the
   *  new sha512 and size; without those the manifest entry would still verify
   *  against the OLD bytes and the install would fail on a hash mismatch. */
  const applyUpdate = async (row: ContentRow) => {
    if (
      !isLocal ||
      packPinned ||
      sessionBusy ||
      row.localOnly || (row.kind !== "modrinth" && row.kind !== "curseforge") ||
      !row.update ||
      !row.projectId ||
      !row.versionId || !row.lockId || row.manual
    )
      throw new Error(t("updateError"));
    if (isModLocked(slug, row.lockId)) throw new Error(t("versionLocked"));
    const resolved = await getCatalog().resolve(row.kind === "curseforge" ? {
      kind: "curseforge", projectId: Number(row.projectId), fileId: Number(row.update.versionId),
    } : {
      kind: "modrinth",
      projectId: row.projectId,
      versionId: row.update.versionId,
    });
    if (!resolved) throw new Error(t("updateError"));
    const folder = row.path.slice(0, row.path.lastIndexOf("/") + 1);
    await replaceFile(
      slug,
      row.path,
      {
        path: `${folder}${resolved.fileName}`,
        sha512: resolved.sha512,
        fileSize: resolved.fileSize,
        source: resolved.source,
      },
      row.lockId,
    );
    updates.forget(updateKey(row, minecraft, loader));
    setOpError(updateKey(row, minecraft, loader), null);
  };

  const updateOne = async (row: ContentRow) => {
    if (writeBusy) return;
    setVersionRow(null);
    setBusyPath(row.path);
    try {
      await applyUpdate(row);
      toast.success(t("updated", { name: row.name }));
      reload();
      onChanged();
    } catch (err) {
      const failure = toOpError(err);
      setOpError(updateKey(row, minecraft, loader), failure);
      toast.error(failureReason(failure, t));
    } finally {
      setBusyPath(null);
    }
  };

  /** Applies exactly the rows the player confirmed in the review dialog.
   *  Sequential, and one failure never abandons the rest: a bulk edit that
   *  stops halfway leaves the manifest in a state nobody asked for. */
  const applyChosen = async (chosen: ContentRow[]) => {
    if (writeBusy || packPinned || chosen.length === 0) return;
    setUpdatingAll(true);
    let done = 0;
    const failed: string[] = [];
    try {
      for (const [index, row] of chosen.entries()) {
        setUpdateProgress(`${index + 1}/${chosen.length} · ${row.name}`);
        try {
          await applyUpdate(row);
          done += 1;
        } catch (err) {
          failed.push(row.name);
          setOpError(updateKey(row, minecraft, loader), toOpError(err));
        }
      }
      if (done > 0) toast.success(t("updateSuccess", { count: done }));
      if (failed.length > 0) {
        toast({
          tone: "warn",
          title: t("updateWarning"),
          msg: failed.join(", "),
        });
      }
      setReviewRows(null);
      reload();
      onChanged();
    } finally {
      setUpdatingAll(false);
      setUpdateProgress(null);
    }
  };

  /** Ask first when switching something OFF that other enabled mods need.
   *  Switching ON never breaks anything, so it is never interrupted. */
  const requestToggle = (row: ContentRow) => {
    const names = row.enabled ? wouldBreak(row.path) : [];
    if (names.length > 0) {
      setConfirmBreak({ row, names, action: "toggle" });
      return;
    }
    void toggle(row);
  };

  const requestRemove = (row: ContentRow) => {
    const names = wouldBreak(row.path);
    if (names.length > 0) {
      setConfirmBreak({ row, names, action: "delete" });
      return;
    }
    if (row.manual) setConfirmDelete(row);
    else void remove(row);
  };

  const loadManifest = async (): Promise<{ manifest: unknown; versionId: string | null } | null> => {
    const manifest = isLocal
      ? await localPackGet(slug).catch(() => null)
      : await packManifestCached(slug).catch(() => null);
    if (!manifest) return null;
    const id = (manifest as { version?: { id?: unknown } }).version?.id;
    return { manifest, versionId: typeof id === "string" ? id : null };
  };

  /** Fetch one declared file that is not on disk. The backend accepts a single
   *  explicit path whatever the marker says; progress comes back as the same
   *  `content://file` events the add-a-mod flow uses. */
  const downloadMissing = async (row: ContentRow) => {
    const key = row.path.toLowerCase();
    eventPaths.current.delete(key);
    setDownloading(prev => new Set(prev).add(key));
    try {
      const source = await loadManifest();
      if (!source) throw new Error(t("downloadDeclined"));
      const ok = await instanceInstallFiles(slug, source.manifest, [row.path], source.versionId);
      if (!ok && !eventPaths.current.has(key)) {
        setDownloading(prev => { const next = new Set(prev); next.delete(key); return next; });
        toast.error(t("downloadDeclined"));
      }
    } catch (err) {
      setDownloading(prev => { const next = new Set(prev); next.delete(key); return next; });
      toast.error((err as { message?: string })?.message ?? t("downloadDeclined"));
    }
  };

  const toggle = async (row: ContentRow) => {
    setBusyPath(row.path);
    // Optimistic: the rename is instant and a round trip here makes the switch
    // feel broken.
    setRows(prev => prev.map((r) => (r.path === row.path ? { ...r, enabled: !r.enabled } : r)));
    try {
      // A manual file has no marker entry and no optional-state to record, so
      // the rename on disk is the whole operation. `instanceOptionalSet` would
      // write an intent for a file no install plan will ever read.
      if (row.manual) {
        await instanceExtraSetEnabled(slug, row.path, !row.enabled);
      } else if (row.feature) {
        // The file belongs to an option: the install pass lets the feature
        // override any per-path state, so writing one here would be ignored.
        const source = await loadManifest();
        const result = await instanceFeatureSet(slug, row.feature.id, !row.enabled, isLocal ? source?.manifest : undefined);
        setGroups(result.groups);
        if (result.missing.length > 0 && source) {
          toast.info(t("optionalDownloading", { count: result.missing.length }));
          await instanceInstallFiles(slug, source.manifest, result.missing, source.versionId);
        }
        reload();
      } else {
        await instanceOptionalSet(slug, row.path, !row.enabled);
      }
      onChanged();
    } catch (err) {
      setRows(
        prev => prev.map((r) => (r.path === row.path ? { ...r, enabled: row.enabled } : r)),
      );
      toast.error((err as { message?: string })?.message ?? t("toggleError"));
    } finally {
      setBusyPath(null);
    }
  };

  const addOwn = async (row: ContentRow, jar: HandJar) => {
    setBusyPath(row.path);
    try {
      await adoptMod(slug, jar);
      toast.success(th("addedToast", { name: row.name }));
      window.dispatchEvent(new Event(HAND_MODS_CHANGED));
      reload();
      onChanged();
    } catch (err) {
      toast.error(failureReason(toOpError(err), t));
    } finally {
      setBusyPath(null);
    }
  };

  const remove = async (row: ContentRow) => {
    setBusyPath(row.path);
    try {
      // Two different operations behind one button. Removing a PACK file edits
      // the manifest and leaves the bytes for the next install pass to sweep;
      // removing a MANUAL file deletes it off disk, because nothing else ever
      // will — the sweep deliberately ignores files it does not own.
      if (row.manual) {
        await instanceExtraDelete(slug, row.path);
      } else {
        await removeFile(slug, row.path);
      }
      updates.forget(updateKey(row, minecraft, loader));
      toast.success(t("removed", { name: row.name }));
      reload();
      onChanged();
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? t("removeError"));
    } finally {
      setBusyPath(null);
    }
  };

  if (loading) {
    return (
      <span className="flex items-center gap-2 py-6 font-mono text-11 text-txt-dim">
        <Spinner size={12} /> {t("loading")}
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* The project page, in the launcher. Keyed on the path so switching
          rows remounts rather than showing the previous mod's body while the
          new fetch lands. */}
      {viewing?.projectId && (
        <ProjectModal
          key={viewing.path}
          t={t}
          platform={viewing.kind === "curseforge" ? "curseforge" : "modrinth"}
          projectId={viewing.projectId}
          fallbackName={viewing.name}
          onClose={() => setViewing(null)}
        />
      )}

      {sourceRow && <ModSourceDialog row={sourceRow} slug={slug} minecraft={minecraft} loader={loader}
        close={() => setSourceRow(null)} saved={() => { setSourceRow(null); reload(); }} />}
      {identify && (
        <Modal open onClose={() => setIdentify(null)} title={t("identify")}>
          <p className="mb-4 text-14 text-txt-muted">
            {t("hashConsent", { count: identify === "all" ? unknownCount : 1 })}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            {identify === "all" && (
              <Button variant="ghost" onClick={() => void checkUpdates()}>{t("knownOnly")}</Button>
            )}
            <Button variant="ghost" onClick={() => void checkUpdates(identify, false)}>{t("modrinthOnly")}</Button>
            <Button onClick={() => void checkUpdates(identify)}>{t("identify")}</Button>
          </div>
        </Modal>
      )}
      {versionRow && (
        <Modal open onClose={() => setVersionRow(null)} title={t("chooseVersion")}>
          <div className="mb-3 flex items-center gap-3">
            <ContentIcon row={versionRow} slug={slug} />
            <div className="min-w-0">
              <strong className="pack-name">{versionRow.name}</strong>
              <p className="break-all font-mono text-12 text-txt-muted">
                {versionRow.fileName}
              </p>
            </div>
          </div>
          <p className="mb-3 text-13 text-txt-muted">{t("versionHint")}</p>
          <div className="scroll max-h-[45vh]">
            {choiceError ? <p>{t("updateCheckError")}</p> : !choices ? (
              <Spinner size={18} />
            ) : choices.length === 0 ? (
              <p>{t("noCompatible")}</p>
            ) : (
              choices.map((file) => {
                const current = file.fileId === versionRow.versionId;
                const label = file.versionNumber ?? file.displayName;
                return (
                  <div
                    key={file.fileId}
                    className="flex items-center justify-between gap-3 border-t border-line py-3"
                  >
                    <div className="min-w-0">
                      <strong className="pack-name">{label}</strong>
                      <p className="text-12 text-txt-muted">
                        {file.releaseType} · {file.datePublished.slice(0, 10)} ·{" "}
                        {formatBytes(file.fileSize)}
                      </p>
                    </div>
                    {current ? (
                      <StatusTag tone="ok">{t("currentVersion")}</StatusTag>
                    ) : file.downloadable === false ? (
                      <StatusTag tone="warn">{t("restricted")}</StatusTag>
                    ) : (
                      <Button
                        size="sm"
                        disabled={writeBusy || packPinned}
                        onClick={() =>
                          void updateOne({
                            ...versionRow,
                            update: {
                              versionId: file.fileId,
                              label,
                              fileName: file.fileName,
                            },
                          })
                        }
                      >
                        {t("useVersion")}
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Modal>
      )}
      <UpdateReview
        slug={slug}
        open={reviewRows !== null}
        rows={reviewRows ?? []}
        busy={updatingAll}
        progress={updateProgress}
        onCancel={() => setReviewRows(null)}
        onConfirm={(chosen) => void applyChosen(chosen)}
      />

      {/* Only manual files reach this. Removing a pack file is recoverable —
          the manifest still describes it and a repair fetches it again — so it
          keeps its one-click behaviour. Deleting a file the player supplied is
          the one action here the launcher cannot undo. */}
      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title={t("deleteFileTitle")}
        size="sm"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-txt-muted">
            {t("deleteFileWarning", { name: confirmDelete?.name ?? "" })}
          </p>
          <p className="font-mono text-xs text-txt-dim">{confirmDelete?.path}</p>
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setConfirmDelete(null)}>
              {t("cancelButton")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon="trash"
              loading={busyPath === confirmDelete?.path}
              onClick={() => {
                const row = confirmDelete;
                setConfirmDelete(null);
                if (row) void remove(row);
              }}
            >
              {t("deleteButton")}
            </Button>
          </div>
        </div>
      </Modal>

      {/* One dialog for both actions: the question is identical — "this breaks
          these mods, still?" — and only the verb on the button differs. It never
          opens for a switch-ON, which cannot break anything. */}
      <Modal
        open={confirmBreak !== null}
        onClose={() => setConfirmBreak(null)}
        title={t("breakTitle")}
        size="sm"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-txt-muted">
            {t("breakWarning", {
              name: confirmBreak?.row.name ?? "",
              names: confirmBreak?.names.join(", ") ?? "",
            })}
          </p>
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setConfirmBreak(null)}>
              {t("cancelButton")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                const pending = confirmBreak;
                setConfirmBreak(null);
                if (!pending) return;
                if (pending.action === "toggle") void toggle(pending.row);
                // A manual file still gets its own irreversible-delete
                // confirmation afterwards; this dialog answers a different
                // question and must not stand in for that one.
                else if (pending.row.manual) setConfirmDelete(pending.row);
                else void remove(pending.row);
              }}
            >
              {confirmBreak?.action === "delete" ? t("deleteButton") : t("breakConfirm")}
            </Button>
          </div>
        </div>
      </Modal>

      <HandModsNotice
        slug={slug}
        items={hand.pending}
        lead={th("contentLead")}
        disabled={writeBusy}
        onSettled={() => {
          reload();
          onChanged();
        }}
      />

      {/* However it got this way. The badge alone reaches only a player who
          scrolls to that row, and a pack that will not start is worth saying
          once at the top. */}
      {brokenByPath.size > 0 && (
        <Banner tone="bad">{t("brokenBanner", { count: brokenByPath.size })}</Banner>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[13.75rem] flex-1">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // Counts what the active filter holds, not the whole pack: on
            // «Mods» the box searches mods, so it says how many.
            placeholder={t(`search.${category}`, { count: inFilter })}
          />
        </div>
        {isLocal && (
          <Button size="sm" variant="pri" icon="plus" onClick={onBrowse}>
            {t("addContent")}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Seg
          value={category}
          onChange={(v) => setCategory(v as ContentCategory)}
          options={[
            { value: "all", label: t("everything") },
            { value: "mod", label: CATEGORY_LABEL.mod },
            { value: "shader", label: CATEGORY_LABEL.shader },
            { value: "resourcepack", label: CATEGORY_LABEL.resourcepack },
            ...(updateCount > 0
              ? [
                  {
                    value: "update",
                    label: `${CATEGORY_LABEL.update} (${updateCount})`,
                  },
                ]
              : []),
          ]}
        />
        <span className="flex-1" />
        {/* Update checking is a local-pack action: a managed pack's versions
            are the server's to pick, and an update the player cannot take is
            just a badge that never goes away. */}
        {isLocal && !packPinned && (
          <>
            {/* One sentence instead of a counter per status: the rows already
                show which mod has an update, is locked or failed. */}
            <span role="status" aria-live="polite" className="flex flex-wrap items-center gap-x-1.5 text-13 text-txt-muted">
              {checkingUpdates ? (
                <span>{progress || t("checkingUpdates")}</span>
              ) : (
                <>
                  {scan.at > 0 ? (
                    <span title={t("lastScan", { time: fmt.dateTime(scan.at) })}>
                      {summary.updates > 0
                        ? t("scanUpdatesShort", { count: summary.updates })
                        : summary.errors === 0 && t("allUpToDate")}
                      {(summary.updates > 0 || summary.errors === 0) && " · "}
                      {t("checkedAgo", { when: fmt.timeAgo(scan.at) })}
                    </span>
                  ) : (
                    summary.checkable > 0 && <span>{t("neverChecked")}</span>
                  )}
                  {summary.errors > 0 && (
                    <span className="text-warn" title={t("keptUpdates")}>
                      · {t("scanFailedShort", { count: summary.errors })}
                    </span>
                  )}
                  {/* Identifying sends file hashes away, so it stays a choice
                      the player makes, never part of the automatic check. */}
                  {unknownCount > 0 && (
                    <button
                      type="button"
                      className="text-accent-bright hover:underline disabled:opacity-40"
                      disabled={writeBusy}
                      onClick={() => setIdentify("all")}
                    >
                      · {t("identifyCount", { count: unknownCount })}
                    </button>
                  )}
                </>
              )}
            </span>
            <span className="grid w-8 place-items-center">
              {checkingUpdates ? (
                <Spinner size={14} className="text-txt-muted" />
              ) : (
                <IconButton
                  name="refresh"
                  size="sm"
                  variant="ghost"
                  title={t("checkUpdates")}
                  aria-label={t("checkUpdates")}
                  disabled={writeBusy}
                  onClick={() => void checkUpdates()}
                />
              )}
            </span>
            {updateCount > 0 && (
              <Button
                size="sm"
                icon="download"
                disabled={writeBusy}
                onClick={() => setReviewRows(pendingUpdates)}
              >
                {t("reviewUpdates", { count: updateCount })}
              </Button>
            )}
          </>
        )}
      </div>

      {visible.length === 0 ? (
        <Empty
          size="panel"
          icon="cube"
          title={t("nothingToShow")}
          description={
            rows.length === 0
              ? isLocal
                ? t("emptyLocal")
                : t("emptyManaged")
              : t("nothingMatches")
          }
        >
          {isLocal && rows.length === 0 && (
            <Button size="sm" variant="pri" icon="plus" onClick={onBrowse}>
              {t("addContent")}
            </Button>
          )}
        </Empty>
      ) : (
        <ul className="flex flex-col">
          {/* Every row is the same grid with the same action cells, so the
              version column and each control sit on one vertical line. */}
          <li
            className={cn(
              "grid items-center gap-3 border-b border-solid border-line px-3 py-2 font-body text-13 font-medium text-txt-dim",
              listGrid,
            )}
          >
            <span />
            <span>{t("colProject")}</span>
            <span className="hidden md:block">{t("colVersion")}</span>
            <span className="flex items-center justify-end gap-0.5">
              {slots.map((slot) => (
                <span key={slot} className={SLOT_WIDTH[slot]} />
              ))}
            </span>
          </li>
          {visible.map((row) => {
            const busy = busyPath === row.path;
            const versioned =
              isLocal && !packPinned && !!row.lockId && (row.isMod || row.kind === "modrinth");
            const locked = versioned && isModLocked(slug, row.lockId);
            const status = statusByPath.get(row.path);
            const base = status?.base;
            const opError = status?.error as OpError | undefined;
            const errorReason = opError
              ? failureReason(opError, t)
              : status?.checkFailed || base === "check_failed"
                ? t("errCheckFailed")
                : null;
            // Null for a hand-dropped jar, an `override` blob or a bare URL —
            // those have no project page, so the row stays inert rather than
            // offering a link that goes nowhere.
            const link = projectUrl(row.kind, row.projectId);
            const open = () => {
              if (link) setViewing(row);
            };
            // Brand colours for the two catalogues, so the source reads at a glance.
            const provider: { icon: IconName; label: string; tone: string } =
              !row.manual && !row.localOnly && row.projectId && row.kind === "modrinth"
                ? { icon: "modrinth", label: KIND_LABEL.modrinth, tone: "text-[#1bd96a]" }
                : !row.manual && !row.localOnly && row.projectId && row.kind === "curseforge"
                  ? { icon: "curseforge", label: KIND_LABEL.curseforge, tone: "text-[#f16436]" }
                  : row.kind === "url"
                    ? { icon: "link", label: KIND_LABEL.url, tone: "text-info" }
                    : { icon: "folder", label: row.manual ? t("chipAdded") : t("local"),
                        tone: row.manual ? "text-warn" : "text-txt-dim" };
            const broken = brokenByPath.get(row.path) ?? [];
            const brokenText = broken
              .map((b) =>
                b.reason === "disabled"
                  ? t("brokenDisabled", { name: displayName(b.to), modId: b.modId })
                  : t("brokenMissing", { modId: b.modId }),
              )
              .join(" · ");
            // One line under the name, the most urgent thing first: why it will
            // not load, why the last action failed, then what it is.
            const subline: { text: string; tone: Tone; state: boolean } | null = brokenText
              ? { text: brokenText, tone: "bad", state: true }
              : errorReason
                ? { text: errorReason, tone: "bad", state: true }
                : row.manual
                  ? { text: t("chipAdded"), tone: "warn", state: true }
                  : row.feature
                    ? { text: t("controlledByOption", { name: row.feature.name }), tone: "neutral", state: false }
                    : !row.enabled
                    ? { text: t("disabledBadge"), tone: "neutral", state: true }
                    : !row.installed && !downloading.has(row.path.toLowerCase())
                      ? { text: t("notInstalledBadge"), tone: "warn", state: true }
                      : row.author
                      ? { text: row.author, tone: "neutral", state: false }
                      : null;
            const current = row.update?.fromLabel ?? row.versionLabel ?? row.fileName;
            const needers = neededBy(row.path);
            const deleteTitle = [
              row.manual ? t("deleteFileTitle") : t("deletePackFileTitle"),
              needers.length > 0 ? t("neededBy", { names: needers.join(", ") }) : "",
            ].filter(Boolean).join(" · ");
            const canChooseVersion =
              versioned && (((row.kind === "modrinth" || row.kind === "curseforge") && !!row.projectId) || needsMatch(row));
            // Still offered on a jar the player chose to keep out of the pack.
            const own = row.manual
              ? hand.items.find((item) => item.kind === "added" && item.file?.path === row.path)?.file
              : undefined;
            const menuItems: MenuItem[] = [
              ...(own
                ? [{
                    icon: "plus" as const,
                    label: th("addAction"),
                    disabled: writeBusy,
                    onSelect: () => void addOwn(row, own),
                  }]
                : []),
              ...(versioned
                ? [{
                    icon: "lock" as const,
                    label: t(locked ? "unlockVersion" : "lockVersion"),
                    disabled: writeBusy,
                    onSelect: () => toggleLock(row),
                  }]
                : []),
              ...(versioned && row.linkable
                ? [{
                    icon: "swap" as const,
                    label: `${t("modSource")}: ${row.localOnly ? t("localOnly") : row.projectId ? KIND_LABEL[row.kind] : t("local")}`,
                    disabled: writeBusy || locked,
                    onSelect: () => setSourceRow(row),
                  }]
                : []),
              ...(link
                ? [{ icon: "external" as const, label: t("openProject"), onSelect: open }]
                : []),
            ];
            const cell = (slot: Slot) => {
              if (slot === "update") {
                if (busy) return <Spinner size={14} className="text-txt-muted" />;
                if (versioned && !locked && row.update) {
                  return (
                    <IconButton
                      name="download"
                      size="sm"
                      variant="ghost"
                      className="text-accent-bright hover:text-txt"
                      title={`${t("updateSingle")} → ${row.update.label}`}
                      aria-label={`${t("updateSingle")} ${row.name}`}
                      disabled={writeBusy}
                      onClick={() => void updateOne(row)}
                    />
                  );
                }
                if (!row.installed && row.enabled && !row.manual && anyInstalled &&
                    !downloading.has(row.path.toLowerCase())) {
                  return (
                    <IconButton
                      name="download"
                      size="sm"
                      variant="ghost"
                      className="text-warn hover:text-txt"
                      title={t("downloadMissing")}
                      aria-label={`${t("downloadMissing")} ${row.name}`}
                      disabled={writeBusy}
                      onClick={() => void downloadMissing(row)}
                    />
                  );
                }
                if (base === "manual_download" && row.projectId) {
                  return (
                    <IconButton
                      name="external"
                      size="sm"
                      variant="ghost"
                      className="text-warn"
                      title={t("chipManualHint")}
                      aria-label={`${t("chipManualHint")} ${row.name}`}
                      onClick={() => {
                        const url = projectUrl("curseforge", row.projectId);
                        if (url) void openUrl(url).catch(() => {});
                      }}
                    />
                  );
                }
                return null;
              }
              if (slot === "versions") {
                if (!canChooseVersion) return null;
                const identifyFirst = needsMatch(row);
                return (
                  <IconButton
                    name={identifyFirst ? "search" : "swap"}
                    size="sm"
                    variant="ghost"
                    title={t(locked ? "versionLocked" : identifyFirst ? "identifyShort" : "chooseVersion")}
                    aria-label={`${t(identifyFirst ? "identifyShort" : "chooseVersion")} ${row.name}`}
                    disabled={writeBusy || locked}
                    onClick={() => (identifyFirst ? setIdentify(row) : setVersionRow(row))}
                  />
                );
              }
              if (slot === "toggle") {
                // Managed packs allow the toggle only where the manifest
                // declares the file optional; local packs own every file. A
                // manual file is the player's own, so it is toggleable and
                // deletable in a MANAGED pack too.
                if (!(isLocal || row.optional || row.manual || row.feature)) return null;
                return (
                  <Toggle
                    checked={row.enabled}
                    onChange={() => requestToggle(row)}
                    aria-label={t("toggleFileLabel", { name: row.name })}
                  />
                );
              }
              if (slot === "trash") {
                if (!(isLocal || row.manual)) return null;
                return (
                  <IconButton
                    name="trash"
                    size="sm"
                    variant="ghost"
                    className="text-txt-dim hover:text-bad"
                    title={deleteTitle}
                    aria-label={`${t("deleteAction")} ${row.name}`}
                    disabled={locked || writeBusy}
                    onClick={() => requestRemove(row)}
                  />
                );
              }
              if (menuItems.length === 0) return null;
              return (
                <Menu
                  align="end"
                  aria-label={`${t("moreActions")} ${row.name}`}
                  items={menuItems}
                  trigger={
                    <IconButton
                      name="more"
                      size="sm"
                      variant="ghost"
                      aria-label={`${t("moreActions")} ${row.name}`}
                    />
                  }
                />
              );
            };
            return (
              <li
                key={row.path}
                className={cn(
                  "grid items-center gap-3 border-b border-solid border-line px-3 py-2 hover:bg-panel-2",
                  listGrid,
                  link && "cursor-pointer",
                )}
                // `button`, not `link`: this opens a panel inside the app, it
                // does not navigate anywhere. Keyboard users need the role and
                // the keys explicitly — an <li> gives them neither.
                {...(link
                  ? {
                      role: "button",
                      tabIndex: 0,
                      // Named by the mod alone: without this the row's name is
                      // every label inside it, actions included.
                      "aria-label": row.name,
                      onClick: open,
                      onKeyDown: (event: KeyboardEvent) => {
                        if (event.target !== event.currentTarget) return;
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          open();
                        }
                      },
                    }
                  : {})}
              >
                {/* A switched-off mod is dimmed rather than badged: the toggle
                    on the right already says it, so only the content fades. */}
                <span className={cn(!row.enabled && "opacity-50")}>
                  <ContentIcon slug={slug} row={row} size={36} />
                </span>

                <span className={cn("flex min-w-0 flex-col gap-0.5", !row.enabled && "opacity-60")}>
                  <span className="flex min-w-0 items-center gap-2">
                    {/* Until the catalogue answers, a row only knows its jar name;
                        a placeholder beats a raw filename that changes a second later. */}
                    {naming && row.name === row.fileName ? (
                      <>
                        <Skeleton w={160} h={14} />
                        <span className="sr-only">{row.fileName}</span>
                      </>
                    ) : (
                      <span className="min-w-0 truncate text-14 font-bold text-txt" title={row.name}>
                        {row.name}
                      </span>
                    )}
                    <Tooltip label={provider.label} className="shrink-0">
                      <span className={cn("inline-flex", provider.tone)} aria-label={provider.label} role="img">
                        <Icon name={provider.icon} size={13} />
                      </span>
                    </Tooltip>
                    {/* `new`, matching the browser's Fabric marker: a mod the
                        pack only runs because of Connector should look the same
                        wherever it is listed. */}
                    {row.loader === "fabric" && (
                      <StatusTag tone="accent" className="shrink-0">
                        {t("loaderFabric")}
                      </StatusTag>
                    )}
                    {/* Downloading wins over "sin instalar": both are true
                        while a just-added mod is in flight, and only one of
                        them tells the player something is happening. */}
                    {downloading.has(row.path.toLowerCase()) ? (
                      <Tooltip label={t("downloadingBadge")} className="shrink-0">
                        <span className="inline-flex text-info" role="img" aria-label={t("downloadingBadge")}>
                          <Spinner size={12} />
                        </span>
                      </Tooltip>
                    ) : (
                      // The subline already says «Sin instalar» in words when it
                      // has nothing more urgent to say; the icon is only for the
                      // rows where an error took that line.
                      !row.installed && subline?.text !== t("notInstalledBadge") && (
                        <Tooltip label={t("notInstalledBadge")} className="shrink-0">
                          <span className="inline-flex text-warn" role="img" aria-label={t("notInstalledBadge")}>
                            <Icon name="clock" size={13} />
                          </span>
                        </Tooltip>
                      )
                    )}
                  </span>
                  {subline && (
                    subline.state ? (
                      <StatusTag tone={subline.tone} title={subline.text} className="min-w-0 max-w-full">
                        <span className="truncate">{subline.text}</span>
                      </StatusTag>
                    ) : (
                      <span className="truncate text-13 text-txt-dim" title={subline.text}>
                        {subline.text}
                      </span>
                    )
                  )}
                </span>

                <span
                  className={cn("hidden min-w-0 flex-col gap-0.5 font-mono text-12 md:flex", !row.enabled && "opacity-60")}
                  title={`${row.fileName} · ${formatBytes(row.size)}`}
                >
                  <span className="flex min-w-0 items-center gap-1 text-txt-muted">
                    {locked && (
                      <Icon name="lock" size={12} className="shrink-0 text-accent" aria-label={t("locked")} />
                    )}
                    <span className="truncate">{current}</span>
                  </span>
                  {row.update && (
                    <span className="truncate text-accent-bright">→ {row.update.label}</span>
                  )}
                </span>

                {/* Stops the row's link from firing behind every action: the
                    toggle, update and delete controls all live inside the
                    clickable row, and a delete that also opens Modrinth is
                    not what anyone pressed. */}
                <span
                  className="flex items-center justify-end gap-0.5"
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  {slots.map((slot) => (
                    <span key={slot} className={cn("flex items-center justify-center", SLOT_WIDTH[slot])}>
                      {cell(slot)}
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
