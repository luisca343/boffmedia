import { useEffect, useState } from "react";

import {
  Button,
  CatalogIcon,
  ProjectDescription,
  Spinner,
  StatusTag,
  bestFile,
  getCatalog,
  projectUrl,
  type CatalogLoader,
  type ModFile,
  type ModSearchHit,
  useProjectFiles,
} from "@boffmedia/ui";

import { type PackProject, type SideKind, baseName, sideKind, updateTarget } from "./browseModel";

// The right-hand panel of «Añadir contenido»: the selected project in full,
// beside the list rather than over it.

export type DetailText = {
  addToPack: string;
  updateTo: (version: string) => string;
  inPack: string;
  loading: string;
  links: { modrinth: string; source: string; discord: string };
  inPackBox: string;
  have: string;
  willInstall: string;
  worksOn: string;
  side: Record<SideKind, string>;
  sideNote: Partial<Record<SideKind, string>>;
  needsBox: string;
  depInPack: string;
  depWillAdd: string;
  versionsBox: string;
  noVersions: string;
  choose: string;
  installedVersion: string;
  releaseType: Record<ModFile["releaseType"], string>;
  category: (id: string) => string;
};

const SIDE_TONE = { client: "warn", server: "info", both: "info" } as const;
const LOADERS = new Set(["forge", "neoforge", "fabric", "quilt"]);

export function ProjectPanel({
  hit,
  downloads,
  minecraft,
  loader,
  entry,
  addedNow,
  inPackIds,
  busy,
  locked,
  text,
  onAdd,
  onUpdate,
  onDepsKnown,
}: {
  hit: ModSearchHit;
  downloads: string;
  minecraft: string;
  /** Already narrowed by the page: the pack's loader, `fabric` for a Connector
   *  hit, `undefined` for a type that has no loader. */
  loader: CatalogLoader | undefined;
  /** What the pack holds of this project, if anything. */
  entry: PackProject | undefined;
  addedNow: boolean;
  inPackIds: ReadonlySet<string>;
  busy: boolean;
  locked: boolean;
  text: DetailText;
  /** Adds the project (no file given: the newest stable) or the chosen file. */
  onAdd: (file?: ModFile) => void;
  /** Replaces the pack's file with this one. */
  onUpdate: (file: ModFile) => void;
  /** Tells the list the project's required dependencies, so its row can say
   *  «Necesita …» without a lookup of its own. */
  onDepsKnown: (projectId: string, names: string[]) => void;
}) {
  const { project, files, loading } = useProjectFiles(
    hit,
    minecraft,
    loader,
    false,
  );
  const best = bestFile(files);
  const installedFile = entry
    ? files.find((f) => f.fileId === entry.versionId)
    : undefined;
  const target = entry ? updateTarget(files, entry.versionId) : best;
  // The file whose dependencies matter: what is about to be installed, or the
  // one already there when the pack is current.
  const relevant = target ?? installedFile ?? best;

  const requiredDeps = (relevant?.dependencies ?? []).filter(
    (d) => d.relation === "required",
  );
  const depKey = requiredDeps.map((d) => d.projectId).join(",");
  const [depNames, setDepNames] = useState<Record<string, string>>({});
  useEffect(() => {
    if (requiredDeps.length === 0) {
      onDepsKnown(hit.projectId, []);
      return;
    }
    let live = true;
    void getCatalog()
      .projectSummaries(
        "modrinth",
        requiredDeps.map((d) => d.projectId),
      )
      .catch(() => [] as ModSearchHit[])
      .then((found) => {
        if (!live) return;
        const names: Record<string, string> = {};
        for (const f of found) names[f.projectId] = f.name;
        setDepNames(names);
        onDepsKnown(
          hit.projectId,
          requiredDeps.map((d) => names[d.projectId] ?? d.projectId),
        );
      });
    return () => {
      live = false;
    };
    // `depKey` stands for the dependency list; `onDepsKnown` is stable enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depKey, hit.projectId]);

  const sides = sideKind({
    clientSide: project?.clientSide ?? hit.clientSide,
    serverSide: project?.serverSide ?? hit.serverSide,
  });
  const category = (project?.categories ?? hit.categories).find(
    (c) => !LOADERS.has(c),
  );
  const description = project?.description || project?.summary || "";
  const modrinthUrl = projectUrl("modrinth", hit.slug || hit.projectId);
  const links = [
    modrinthUrl && { href: modrinthUrl, label: text.links.modrinth },
    project?.sourceUrl && { href: project.sourceUrl, label: text.links.source },
    project?.discordUrl && {
      href: project.discordUrl,
      label: text.links.discord,
    },
  ].filter((l): l is { href: string; label: string } => Boolean(l));

  const versionName = (f: ModFile) => f.versionNumber || f.displayName;

  return (
    <div className="bm-scroll flex min-h-0 flex-col gap-3.5 overflow-y-auto">
      <div className="grid grid-cols-[4rem_1fr] items-center gap-3.5">
        <CatalogIcon src={hit.iconUrl} size={64} />
        <div className="min-w-0">
          <h2 className="font-display text-24/none font-extrabold uppercase text-txt">
            {hit.name}
          </h2>
          <p className="mt-1 text-13 text-txt-muted">
            {[
              hit.author,
              `↓ ${downloads}`,
              category && (
                <span key="c" className="capitalize">
                  {text.category(category)}
                </span>
              ),
            ]
              .filter(Boolean)
              .map((part, i) => (
                <span key={i}>
                  {i > 0 && " · "}
                  {part}
                </span>
              ))}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {entry && target ? (
          <Button
            variant="pri"
            loading={busy}
            disabled={locked}
            onClick={() => onUpdate(target)}
          >
            {text.updateTo(versionName(target))}
          </Button>
        ) : entry || addedNow ? (
          <Button variant="pri" disabled>
            {text.inPack}
          </Button>
        ) : (
          <Button
            variant="pri"
            icon="plus"
            loading={busy}
            disabled={locked || loading || !best}
            onClick={() => onAdd()}
          >
            {text.addToPack}
          </Button>
        )}
        {links.map((l) => (
          <a
            key={l.label}
            href={l.href}
            target="_blank"
            rel="noreferrer"
            className="focus-ring text-13 text-accent-bright hover:underline"
          >
            {l.label}
          </a>
        ))}
      </div>

      {description && (
        <div className="text-14 text-txt-muted">
          <ProjectDescription markup={description} />
        </div>
      )}

      {loading ? (
        <span className="flex items-center gap-2 text-13 text-txt-dim">
          <Spinner size={12} /> {text.loading}
        </span>
      ) : (
        <>
          <Box title={text.inPackBox}>
            {entry && (
              <Kv label={text.have}>
                <span className="font-mono text-13 text-txt">
                  {installedFile?.fileName ?? baseName(entry.path)}
                </span>
              </Kv>
            )}
            {target && (
              <Kv label={text.willInstall}>
                <span className="font-mono text-13 text-txt">
                  {target.fileName}
                </span>
              </Kv>
            )}
            {sides && (
              <Kv label={text.worksOn}>
                <span className="flex items-center gap-2">
                  <StatusTag tone={SIDE_TONE[sides]}>{text.side[sides]}</StatusTag>
                  {text.sideNote[sides] && (
                    <span className="text-13 text-txt-dim">
                      · {text.sideNote[sides]}
                    </span>
                  )}
                </span>
              </Kv>
            )}
          </Box>

          {requiredDeps.length > 0 && (
            <Box title={text.needsBox}>
              {requiredDeps.map((d) => (
                <div
                  key={d.projectId}
                  className="flex items-center justify-between gap-2.5 text-14 text-txt"
                >
                  <span>{depNames[d.projectId] ?? d.name ?? d.projectId}</span>
                  {inPackIds.has(d.projectId) ? (
                    <StatusTag tone="ok">{text.depInPack}</StatusTag>
                  ) : (
                    <StatusTag tone="info">{text.depWillAdd}</StatusTag>
                  )}
                </div>
              ))}
            </Box>
          )}

          <Box title={text.versionsBox}>
            {files.length === 0 ? (
              <p className="text-13 text-txt-dim">{text.noVersions}</p>
            ) : (
              files.slice(0, 8).map((f, i) => {
                const have = entry?.versionId === f.fileId;
                return (
                  <div
                    key={f.fileId}
                    className={
                      "grid grid-cols-[1fr_auto_auto] items-center gap-3 border-solid border-line py-1.5 text-13 " +
                      (i > 0 ? "border-t" : "")
                    }
                  >
                    <span className="min-w-0 truncate font-mono text-13 text-txt">
                      {versionName(f)}
                    </span>
                    <StatusTag tone={f.releaseType === "release" ? "ok" : "warn"}>
                      {text.releaseType[f.releaseType]}
                    </StatusTag>
                    {have ? (
                      <span className="text-13 text-txt-dim">
                        {text.installedVersion}
                      </span>
                    ) : f.downloadable ? (
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => (entry ? onUpdate(f) : onAdd(f))}
                        className="focus-ring text-13 text-accent-bright hover:underline disabled:opacity-disabled"
                      >
                        {text.choose}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                );
              })
            )}
          </Box>
        </>
      )}
    </div>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border border-solid border-line bg-base px-3.5 py-3">
      <h3 className="text-13 font-semibold text-txt-muted">{title}</h3>
      {children}
    </section>
  );
}

function Kv({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2.5 text-13">
      <span className="text-txt-dim">{label}</span>
      {children}
    </div>
  );
}
