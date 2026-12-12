"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import { Button, Icon, IconButton, MiniTag } from "./ui";
import { backlinks, outgoing, outline, type LinkIndexEntry } from "../_utils/wikilinks";
import { buildGraph, filterNodes, layout, neighbours, noteNodeId, type GraphNode } from "../_utils/graphLayout";
import { wordCount } from "../_utils/content";
import { fullDate } from "../_utils/format";
import { MARKERS, markerOfType, toMarkerKey } from "../_utils/colors";
import type { NoteVM } from "../_types";
import { HistoryPanel } from "./HistoryPanel";

// The page's details panel (RF-14): Esquema (jump between headings), Enlaces (RF-21: who links here,
// what this note links to, a small local map) and Info. Info shows only what the API can back today:
// created / edited, size, folder, tags and marker colour. Historial (RF-42..44) lists the note's versions.
//
// Layout: 300px beside the page (270 at m-compact). At m-narrow / m-compact it floats over the
// page's right edge, at m-phone it is a bottom sheet; the parent must be `relative`.
interface ContextPanelProps {
  note: NoteVM;
  /** Current HTML of the open note (outline + word count). */
  activeContent: string;
  /** Live word count from the editor; derived from `activeContent` when omitted. */
  words?: number;
  folders: NoteFolder[];
  tags: NoteTag[];
  onScrollTo: (title: string) => void;
  onClose?: () => void;
  /** Makes the Carpeta chip a button that opens "Mover a…". */
  onMove?: () => void;
  /** Makes the Color chip a button that opens the marker picker. */
  onColor?: () => void;
  /** Link data for the Enlaces tab; without it the tab is not offered. */
  links?: LinksData;
  /** A restored version replaced the note: the page must load the new text. Without it the Historial tab is not offered. */
  onRestored?: () => void;
}

/** What the Enlaces tab reads: the library link index joined with the live notes, plus handlers. */
export interface LinksData {
  index: LinkIndexEntry[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  notes: NoteVM[];
  onOpenNote: (id: number) => void;
  /** Creates the note for an unresolved title. */
  onCreate: (title: string) => void;
  /** Opens the Mapa focused on this note. */
  onOpenMap: (id: number) => void;
}

type Tab = "outline" | "links" | "info" | "history";

const TABS: readonly Tab[] = ["outline", "links", "info", "history"];

export function ContextPanel(props: ContextPanelProps) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const { note, activeContent, folders, tags } = props;
  const [tab, setTab] = useState<Tab>("outline");
  const uid = useId();

  const headings = useMemo(() => outline(activeContent), [activeContent]);
  const folder = folders.find((f) => f.id === note.folderId);
  // A sharee does not own the folder: its id is not in their list, so it is not «Raíz» either.
  const folderLabel = folder ? folder.name : note.folderId != null ? t("panel.sharedFolder") : t("move.root");
  const resolvedTags = note.tags.map((id) => tags.find((x) => x.id === id)).filter((x): x is NoteTag => !!x);
  const marker = markerOfType((note as { type?: number | null }).type);
  const words = props.words ?? wordCount(activeContent);

  return (
    <aside
      aria-label={t("panel.label")}
      className="flex min-h-0 w-[300px] flex-none flex-col border-l border-nt-line bg-nt-paper m-compact:w-[270px] m-rail:absolute m-rail:inset-y-0 m-rail:right-0 m-rail:z-20 m-rail:border-nt-line2 m-rail:shadow-[var(--nt-shadow)] m-phone:absolute m-phone:inset-x-0 m-phone:bottom-0 m-phone:left-0 m-phone:top-auto m-phone:h-[72%] m-phone:w-auto m-phone:rounded-t-[18px] m-phone:border m-phone:border-nt-line2"
    >
      <div className="flex h-14 flex-none items-center gap-1 border-b border-nt-line px-2.5 m-compact:h-11 m-compact:px-1">
        <div role="tablist" aria-label={t("panel.label")} className="inline-flex flex-1 gap-0.5 rounded-[9px] bg-nt-hover-strong p-[3px] m-compact:gap-px m-compact:p-0.5">
          {TABS.filter((k) => (k === "links" ? !!props.links : k === "history" ? !!props.onRestored : true)).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={`${uid}-tab-${k}`}
              aria-selected={tab === k}
              aria-controls={`${uid}-body`}
              onClick={() => setTab(k)}
              className={`inline-flex h-7 min-w-0 flex-1 items-center justify-center rounded-[7px] px-1.5 text-[13px] font-semibold m-compact:px-0.5 m-compact:text-[12px] m-phone:h-10 m-phone:px-1.5 m-phone:text-[13px] ${
                tab === k ? "bg-nt-raise text-nt-ink shadow-[0_1px_3px_rgb(20_27_45/.18)]" : "text-nt-ink2"
              }`}
            >
              {t(`panel.${k}`)}
            </button>
          ))}
        </div>
        {props.onClose && (
          <IconButton onClick={props.onClose} aria-label={t("page.closeDetails")}>
            <Icon name="x" size={18} />
          </IconButton>
        )}
      </div>

      <div
        id={`${uid}-body`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${tab}`}
        className="nt-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-[30px] pt-3.5 text-[13.5px]"
      >
        {tab === "outline" &&
          (headings.length ? (
            headings.map((h, i) => (
              <button
                key={i}
                type="button"
                onClick={() => props.onScrollTo(h.text)}
                className={`block w-full rounded-[7px] px-2 py-1.5 text-left font-[550] text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink ${
                  h.level === 1 ? "" : h.level === 2 ? "pl-4" : "pl-[22px] font-normal"
                }`}
              >
                {h.text}
              </button>
            ))
          ) : (
            <p className="mx-2 my-1.5 text-nt-ink3">{t("panel.outlineEmpty")}</p>
          ))}

        {tab === "links" && props.links && <LinksTab note={note} folders={folders} data={props.links} />}

        {tab === "history" && props.onRestored && (
          <HistoryPanel
            noteId={note.id}
            noteTitle={note.title}
            role={note.role}
            currentHtml={activeContent}
            onRestored={props.onRestored}
          />
        )}

        {tab === "info" && (
          <dl className="m-0 grid grid-cols-[96px_1fr] items-start gap-x-2.5 gap-y-[9px]">
            <Row label={t("panel.folder")}>
              <Chip onClick={props.onMove} aria-label={props.onMove ? t("page.moveTo") : undefined}>
                <Icon name="folder" size={13} />
                {folderLabel}
              </Chip>
            </Row>
            <Row label={t("panel.color")}>
              <Chip onClick={props.onColor} aria-label={props.onColor ? t("page.color") : undefined}>
                {marker ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-[13px] w-[7px] -rotate-[8deg] rounded-[3px_5px_4px_6px]"
                    style={{ background: `rgb(${MARKERS[marker].rgb})` }}
                  />
                ) : (
                  <span aria-hidden="true" className="inline-block h-[13px] w-[7px] -rotate-[8deg] rounded-[3px_5px_4px_6px] shadow-[inset_0_0_0_1.5px_var(--nt-line2)]" />
                )}
                {t(`colors.${marker ?? "none"}`)}
              </Chip>
            </Row>
            <Row label={t("panel.tags")}>
              {resolvedTags.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {resolvedTags.map((tag) => (
                    <MiniTag key={tag.id} label={tag.label} color={tag.color} />
                  ))}
                </span>
              ) : (
                <span className="text-nt-ink3">{t("panel.noTags")}</span>
              )}
            </Row>
            <Row label={t("panel.created")}>{fullDate(note.createdMs, locale)}</Row>
            <Row label={t("panel.edited")}>{fullDate(note.updatedMs, locale)}</Row>
            <Row label={t("panel.size")}>{t("panel.words", { count: words })}</Row>
          </dl>
        )}
      </div>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-nt-ink3">{label}</dt>
      <dd className="m-0 min-w-0">{children}</dd>
    </>
  );
}

// `.chip`: 24px pill. A button only when the page wired an action to it.
function Chip({
  children,
  onClick,
  ...rest
}: {
  children: ReactNode;
  onClick?: () => void;
  "aria-label"?: string;
}) {
  const cls = "inline-flex h-6 max-w-full items-center gap-[5px] whitespace-nowrap rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} hover:bg-nt-press hover:text-nt-ink`} {...rest}>
      {children}
    </button>
  ) : (
    <span className={cls}>{children}</span>
  );
}

const LOCAL_W = 268;
const LOCAL_H = 170;
const LOCAL_MAX = 6;

function folderRgb(folders: NoteFolder[], folderId: number | null | undefined): string | null {
  const f = folders.find((x) => x.id === folderId);
  const m = f ? toMarkerKey(f.color) : null;
  return m ? MARKERS[m].rgb : null;
}

function LinksTab({ note, folders, data }: { note: NoteVM; folders: NoteFolder[]; data: LinksData }) {
  const t = useTranslations("notas");
  const { index, notes } = data;
  const snippetOf = useMemo(() => new Map(index.map((e) => [e.id, e.snippet])), [index]);
  const from = useMemo(() => backlinks(note.id, index, notes), [note.id, index, notes]);
  const to = useMemo(() => outgoing(note.id, index, notes).filter((l) => l.id !== note.id), [note.id, index, notes]);

  // Local map: the note, up to six of its neighbours, ghosts for the uncreated ones.
  const local = useMemo(() => {
    const g = buildGraph(notes, index);
    const me = noteNodeId(note.id);
    const near = [...neighbours(g.edges, me)].slice(0, LOCAL_MAX);
    const keep = new Set([me, ...near]);
    const sub = filterNodes(g, (n) => keep.has(n.id));
    return { graph: sub, pos: layout(sub, { width: LOCAL_W, height: LOCAL_H, pad: 34, center: me }), me };
  }, [note.id, notes, index]);

  if (data.loading && index.length === 0) {
    return <p className="mx-2 my-1.5 text-nt-ink3">{t("links.loading")}</p>;
  }
  if (data.failed) {
    return (
      <div className="mx-2 my-1.5 flex flex-col items-start gap-2 text-nt-ink2">
        <p className="m-0">{t("links.failed")}</p>
        <Button variant="neutral" size="sm" onClick={data.onRetry}>
          {t("links.retry")}
        </Button>
      </div>
    );
  }

  const nodeBtn = (n: GraphNode) => {
    const p = local.pos.get(n.id);
    if (!p) return null;
    const self = n.id === local.me;
    const rgb = n.ghost ? null : folderRgb(folders, n.folderId);
    const label = n.title || t("list.untitled");
    return (
      <button
        key={n.id}
        type="button"
        disabled={self}
        onClick={() => (n.noteId != null ? data.onOpenNote(n.noteId) : data.onCreate(n.title))}
        aria-label={n.ghost ? t("links.createAria", { title: label }) : t("links.openAria", { title: label })}
        title={label}
        style={{ left: `${(p.x / LOCAL_W) * 100}%`, top: `${(p.y / LOCAL_H) * 100}%` }}
        className={`absolute z-[1] flex h-6 max-w-[104px] -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-2 text-[11px] font-semibold disabled:cursor-default ${
          n.ghost ? "border-dashed border-nt-line2 bg-nt-paper text-nt-ink3" : "border-nt-line2 bg-nt-raise text-nt-ink"
        } ${self ? "!border-nt-ink shadow-[2px_3px_0_rgb(var(--nt-mk))]" : "hover:border-nt-ink"}`}
      >
        {!n.ghost && (
          <i
            aria-hidden="true"
            className="size-2.5 flex-none rounded-full bg-nt-line2"
            style={rgb ? { background: `rgb(${rgb})` } : undefined}
          />
        )}
        <span className="truncate">{label}</span>
      </button>
    );
  };

  return (
    <>
      <div className="relative mb-3.5 h-[170px] overflow-hidden rounded-xl border border-nt-line" role="group" aria-label={t("links.localMap")}>
        <svg aria-hidden="true" viewBox={`0 0 ${LOCAL_W} ${LOCAL_H}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
          {local.graph.edges.map((e, i) => {
            const a = local.pos.get(e.a);
            const b = local.pos.get(e.b);
            if (!a || !b) return null;
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="var(--nt-line2)"
                strokeWidth={2}
                strokeDasharray={e.ghost ? "5 4" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        {local.graph.nodes.map(nodeBtn)}
      </div>

      <h3 className="mx-2 mb-1 mt-1 font-nt-display text-[14px] font-bold text-nt-ink2 [font-variation-settings:'wdth'_84]">
        {t("links.from", { count: from.length })}
      </h3>
      {from.length ? (
        from.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => data.onOpenNote(l.id)}
            className="block w-full rounded-[9px] px-[9px] py-2 text-left hover:bg-nt-hover-strong"
          >
            <b className="block truncate text-[13.5px]">{l.title || t("list.untitled")}</b>
            {l.snippet && <span className="line-clamp-2 block text-[12.5px] text-nt-ink3">{l.snippet}</span>}
          </button>
        ))
      ) : (
        <p className="mx-2 my-1.5 text-nt-ink3">{t("links.fromEmpty")}</p>
      )}

      <h3 className="mx-2 mb-1 mt-3.5 font-nt-display text-[14px] font-bold text-nt-ink2 [font-variation-settings:'wdth'_84]">
        {t("links.to", { count: to.length })}
      </h3>
      {to.length ? (
        to.map((l) =>
          l.id != null ? (
            <button
              key={l.title}
              type="button"
              onClick={() => data.onOpenNote(l.id!)}
              className="block w-full rounded-[9px] px-[9px] py-2 text-left hover:bg-nt-hover-strong"
            >
              <b className="block truncate text-[13.5px]">{l.title}</b>
              {snippetOf.get(l.id) && <span className="line-clamp-2 block text-[12.5px] text-nt-ink3">{snippetOf.get(l.id)}</span>}
            </button>
          ) : (
            <div key={l.title} className="flex items-center gap-2 rounded-[9px] px-[9px] py-1.5">
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[13.5px] text-nt-ink2">{l.title}</b>
                <span className="inline-flex h-5 items-center rounded-full border border-dashed border-nt-line2 px-2 text-[11.5px] font-semibold text-nt-ink3">
                  {t("links.uncreated")}
                </span>
              </span>
              <Button variant="neutral" size="sm" onClick={() => data.onCreate(l.title)} aria-label={t("links.createAria", { title: l.title })}>
                <Icon name="plus" size={14} />
                {t("links.create")}
              </Button>
            </div>
          ),
        )
      ) : (
        <p className="mx-2 my-1.5 text-nt-ink3">{t("links.toEmpty")}</p>
      )}

      <Button variant="neutral" size="sm" className="ml-2 mt-3.5" onClick={() => data.onOpenMap(note.id)}>
        <Icon name="network" size={14} />
        {t("links.seeInMap")}
      </Button>
    </>
  );
}
