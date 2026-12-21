import type {
  CatalogProjectType,
  ModFile,
  ModSearchHit,
  SideSupport,
} from "@boffmedia/ui";
import { bestFile } from "@boffmedia/ui";

// The pure half of the «Añadir contenido» page: what is already in the pack,
// what a row should say, what an undo removes. Kept out of the components so
// every rule here can be tested without a catalog or a manifest on disk.

/** The four tabs, in board order. `modpack` is never browsed from a pack. */
export type BrowseType = Extract<
  CatalogProjectType,
  "mod" | "shader" | "resourcepack" | "datapack"
>;
export const BROWSE_TYPES: BrowseType[] = [
  "mod",
  "shader",
  "resourcepack",
  "datapack",
];

/** Instance folder each type lives in — the same mapping `defaultFolder` writes. */
const FOLDER: Record<BrowseType, string> = {
  mod: "mods",
  shader: "shaderpacks",
  resourcepack: "resourcepacks",
  datapack: "datapacks",
};

/** How many files of each type the manifest already holds, by folder. */
export function countByType(
  files: Array<{ path: string }>,
): Record<BrowseType, number> {
  const out: Record<BrowseType, number> = {
    mod: 0,
    shader: 0,
    resourcepack: 0,
    datapack: 0,
  };
  for (const file of files) {
    const folder = file.path.replace(/\\/g, "/").split("/")[0]?.toLowerCase();
    const type = BROWSE_TYPES.find((t) => FOLDER[t] === folder);
    if (type) out[type] += 1;
  }
  return out;
}

// ── What the pack holds ─────────────────────────────────────────────────────

/** One manifest file that came from a Modrinth project. */
export type PackProject = {
  projectId: string;
  /** Modrinth version id of the jar the pack holds. */
  versionId: string;
  path: string;
};

/** Modrinth-sourced files, keyed by project. A hand-added jar or a CurseForge
 *  file has no project to match a search result against, so it never appears. */
export function packProjectsOf(
  files: Array<{ path: string; source?: unknown }>,
): Map<string, PackProject> {
  const map = new Map<string, PackProject>();
  for (const file of files) {
    const src = file.source as
      | { kind?: string; projectId?: string; versionId?: string }
      | undefined;
    if (src?.kind === "modrinth" && src.projectId && src.versionId) {
      map.set(src.projectId, {
        projectId: src.projectId,
        versionId: src.versionId,
        path: file.path,
      });
    }
  }
  return map;
}

/** The newest file worth offering as an update, or null when the pack is
 *  current. Files arrive newest first. Null also when the pack's own version
 *  sits NEWER than the best stable one in the list (a beta the player chose):
 *  offering to "update" to an older release would be a downgrade. */
export function updateTarget(
  files: ModFile[],
  installedVersionId: string,
): ModFile | null {
  const best = bestFile(files);
  if (!best || best.fileId === installedVersionId) return null;
  const installedAt = files.findIndex((f) => f.fileId === installedVersionId);
  if (installedAt !== -1 && installedAt < files.indexOf(best)) return null;
  return best;
}

// ── Sides ───────────────────────────────────────────────────────────────────

export type SideFilter = "any" | "client" | "server";
export type SideKind = "client" | "server" | "both";

const supported = (side?: SideSupport) => side !== "unsupported";

/** `Cliente` = runs on the client, `Servidor` = runs on the server, judged by
 *  `!= unsupported` only (an `optional` side still runs there). */
export function matchesSide(
  hit: Pick<ModSearchHit, "clientSide" | "serverSide">,
  filter: SideFilter,
): boolean {
  if (filter === "client") return supported(hit.clientSide);
  if (filter === "server") return supported(hit.serverSide);
  return true;
}

/** What the row's side label says, or null when Modrinth did not tell us (a
 *  guess there would be a claim the data does not make). */
export function sideKind(
  hit: Pick<ModSearchHit, "clientSide" | "serverSide">,
): SideKind | null {
  const known = (s?: SideSupport) => s !== undefined && s !== "unknown";
  if (!known(hit.clientSide) || !known(hit.serverSide)) return null;
  const client = supported(hit.clientSide);
  const server = supported(hit.serverSide);
  if (client && server) return "both";
  if (client) return "client";
  if (server) return "server";
  return null;
}

// ── Visible rows ────────────────────────────────────────────────────────────

/** Split the loaded hits into what to show and how many the switch hid.
 *  Projects added during this visit stay visible even with the switch on: the
 *  row that says «Añadido ahora» is the one place to undo it. */
export function filterHits(
  hits: ModSearchHit[],
  opts: {
    hideMine: boolean;
    inPack: ReadonlySet<string>;
    session: ReadonlySet<string>;
    side: SideFilter;
  },
): { shown: ModSearchHit[]; hidden: number } {
  let hidden = 0;
  const shown: ModSearchHit[] = [];
  for (const hit of hits) {
    if (!matchesSide(hit, opts.side)) continue;
    if (
      opts.hideMine &&
      opts.inPack.has(hit.projectId) &&
      !opts.session.has(hit.projectId)
    ) {
      hidden += 1;
      continue;
    }
    shown.push(hit);
  }
  return { shown, hidden };
}

// ── Relative date ───────────────────────────────────────────────────────────

export type Age = { unit: "today" | "day" | "week" | "month" | "year"; n: number };

/** Coarse «hace N …» for the row's last-update stamp. Months are 30 days and
 *  years 365: this is a glance, not a calendar. */
export function relativeAge(iso: string | undefined, now = Date.now()): Age | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;
  const days = Math.max(0, Math.floor((now - then) / 86_400_000));
  if (days < 1) return { unit: "today", n: 0 };
  if (days < 7) return { unit: "day", n: days };
  if (days < 30) return { unit: "week", n: Math.floor(days / 7) };
  if (days < 365) return { unit: "month", n: Math.floor(days / 30) };
  return { unit: "year", n: Math.floor(days / 365) };
}

// ── Undo ────────────────────────────────────────────────────────────────────

/** The paths ONE click added, and so the only ones its undo may remove.
 *  Anything whose project or path the pack already held beforehand is left
 *  alone — a dependency that was already there is not ours to delete. */
export function undoPaths(
  added: Array<{ projectId?: string; path: string }>,
  priorProjects: ReadonlySet<string>,
  priorPaths: ReadonlySet<string>,
): string[] {
  const norm = (p: string) => p.toLowerCase().replace(/\\/g, "/");
  const prior = new Set([...priorPaths].map(norm));
  return added
    .filter(
      (f) =>
        !(f.projectId && priorProjects.has(f.projectId)) &&
        !prior.has(norm(f.path)),
    )
    .map((f) => f.path);
}

/** Only .jar and .zip can be a mod, shader, resource pack or datapack. */
export function isAddableFile(name: string): boolean {
  return /\.(jar|zip)$/i.test(name);
}

/** The project type a dropped or picked file is filed under: a jar is always a
 *  mod; a zip follows the tab the player is on, and on the Mods tab (where a zip
 *  has no home) falls back to the extension default — resource packs. */
export function localFileType(
  fileName: string,
  tab: BrowseType,
): BrowseType {
  if (/\.jar$/i.test(fileName)) return "mod";
  return tab === "mod" ? "resourcepack" : tab;
}

/** Last path segment, either separator. */
export function baseName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

/** The loader's display name from the MANIFEST id (`fabric-loader`, `neoforge`…). */
export function loaderName(loader: string | null | undefined): string {
  switch (loader) {
    case "fabric-loader":
    case "fabric":
      return "Fabric";
    case "quilt-loader":
    case "quilt":
      return "Quilt";
    case "neoforge":
      return "NeoForge";
    case "forge":
      return "Forge";
    default:
      return loader ?? "";
  }
}
